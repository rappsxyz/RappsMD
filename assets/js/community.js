(() => {
  const $ = (selector) => document.querySelector(selector);
  const config = window.RAPPSMD_SUPABASE || {};
  const configured = config.url && config.anonKey &&
    !config.url.includes("YOUR_SUPABASE") && !config.anonKey.includes("YOUR_SUPABASE") &&
    window.supabase?.createClient;
  const authPanel = $("#authPanel"), app = $("#communityApp"), setup = $("#setupNotice");
  const authForm = $("#authForm"), authMessage = $("#authMessage");
  let client, user, profile, authMode = "login", activeRoom = null;
  let roomChannel = null, watchChannel = null, player = null, playerReady = false;
  let currentVideoId = "", syncTimer = null, applyingRemote = false;

  $("#year").textContent = new Date().getFullYear();
  if (!configured) { setup.hidden = false; authPanel.hidden = true; }
  else {
    client = window.supabase.createClient(config.url, config.anonKey);
    boot();
  }

  function say(message, success=false) {
    authMessage.textContent = message || "";
    authMessage.classList.toggle("success", !!success);
  }
  function setMode(mode) {
    authMode = mode;
    document.querySelectorAll("[data-auth-mode]").forEach(b => b.classList.toggle("active", b.dataset.authMode === mode));
    $("#usernameField").hidden = mode !== "signup";
    $("#authSubmit").innerHTML = mode === "signup" ? 'Create account <i data-lucide="user-plus"></i>' : 'Login <i data-lucide="arrow-right"></i>';
    if (window.lucide) lucide.createIcons();
    say("");
  }
  document.querySelectorAll("[data-auth-mode]").forEach(b => b.addEventListener("click", () => setMode(b.dataset.authMode)));

  async function boot() {
    client.auth.onAuthStateChange((_event, session) => {
      if (session?.user) loadApp(session.user);
      else showAuth();
    });
    const { data } = await client.auth.getSession();
    if (data.session?.user) await loadApp(data.session.user);
    else showAuth();
  }
  function showAuth() { user = null; app.hidden = true; authPanel.hidden = false; $("#connectionState").textContent = "Signed out"; }
  async function loadApp(authUser) {
    user = authUser;
    authPanel.hidden = true; app.hidden = false;
    $("#connectionState").textContent = "Connected";
    const { data: p, error } = await client.from("profiles").select("*").eq("id", user.id).maybeSingle();
    if (error) { notify(error.message); return; }
    profile = p || { username: user.user_metadata?.username || user.email?.split("@")[0] || "Member", role:"member" };
    $("#userName").textContent = profile.username;
    $("#userRole").textContent = profile.role || "Member";
    $("#userAvatar").src = profile.avatar_url || "https://api.dicebear.com/9.x/initials/svg?seed=" + encodeURIComponent(profile.username);
    await loadRooms();
    const requestedRoom = new URLSearchParams(location.search).get("room");
    await selectRoom(requestedRoom || "general");
    startPresence();
  }
  authForm.addEventListener("submit", async e => {
    e.preventDefault(); say("Processing...");
    const email = $("#authEmail").value.trim();
    const password = $("#authPassword").value;
    let result;
    if (authMode === "signup") {
      const username = $("#authUsername").value.trim().toLowerCase();
      if (!/^[a-z0-9_]{3,24}$/.test(username)) return say("Username: 3–24 karakter, huruf kecil, angka, atau underscore.");
      result = await client.auth.signUp({ email, password, options:{ data:{ username } } });
      if (!result.error && !result.data.session) say("Cek email untuk konfirmasi akun sebelum login.", true);
    } else result = await client.auth.signInWithPassword({ email, password });
    if (result.error) say(result.error.message);
    else if (result.data.session) say("Login berhasil.", true);
  });

  $("#logoutBtn").addEventListener("click", async () => { await client.auth.signOut(); });
  async function loadRooms() {
    const { data, error } = await client.from("rooms").select("id,name,description,visibility,invite_code,owner_id").order("created_at");
    if (error) { notify(error.message); return; }
    const publicRooms = (data || []).filter(r => r.visibility === "public");
    $("#roomCount").textContent = publicRooms.length;
    const list = $("#roomList"); list.innerHTML = "";
    (data || []).filter(r => r.name !== "general").forEach(room => {
      const b = document.createElement("button"); b.className = "room-link";
      b.innerHTML = '<i data-lucide="' + (room.visibility === "private" ? "lock" : "hash") + '"></i><span></span>';
      b.querySelector("span").textContent = room.name;
      b.addEventListener("click", () => selectRoom(room.id));
      list.append(b);
    });
    if (window.lucide) lucide.createIcons();
  }
  async function selectRoom(roomRef) {
    let query = client.from("rooms").select("*");
    if (roomRef === "general") query = query.eq("name","general").eq("visibility","public").limit(1);
    else query = query.eq("id",roomRef).limit(1);
    const { data, error } = await query.maybeSingle();
    if (error || !data) { notify(error?.message || "Room tidak ditemukan."); return; }
    if (data.visibility === "public") await client.rpc("join_public_room",{target_room:data.id});
    activeRoom = data;
    $("#activeRoomName").textContent = data.name === "general" ? "# general" : data.name;
    $("#activeRoomType").textContent = data.visibility === "private" ? "PRIVATE ROOM" : "PUBLIC CHANNEL";
    $("#activeRoomDescription").textContent = data.description || "Ruang komunitas RappsMD.";
    $("#watchRoomLabel").textContent = data.name;
    const isHost = data.owner_id === user.id;
    $("#youtubeUrl").disabled = !isHost;
    $("#videoForm").querySelector("button").disabled = !isHost;
    $("#youtubeUrl").placeholder = isHost ? "Tempel link YouTube di sini..." : "Host room yang memilih video";
    document.querySelectorAll(".room-link").forEach(b => b.classList.remove("active"));
    const roomBtn = [...document.querySelectorAll(".room-link")].find(b => b.textContent.trim().includes(data.name));
    roomBtn?.classList.add("active");
    await loadMessages();
    await loadWatchState();
    subscribeRoom();
  }
  async function loadMessages() {
    const { data, error } = await client.from("messages").select("id,content,created_at,user_id,profiles(username,avatar_url)").eq("room_id",activeRoom.id).order("created_at",{ascending:true}).limit(100);
    if (error) { $("#messages").innerHTML = '<div class="empty-state">Tidak bisa memuat pesan: '+escapeHtml(error.message)+'</div>'; return; }
    renderMessages(data || []);
  }
  function renderMessages(rows) {
    const box = $("#messages"); box.innerHTML = "";
    if (!rows.length) { box.innerHTML = '<div class="empty-state">Belum ada pesan. Mulai percakapan pertama! ✨</div>'; return; }
    rows.forEach(row => {
      const name = row.profiles?.username || "Member";
      const avatar = row.profiles?.avatar_url || "https://api.dicebear.com/9.x/initials/svg?seed="+encodeURIComponent(name);
      const el = document.createElement("article"); el.className = "message";
      const img = document.createElement("img"); img.src = avatar; img.alt = "";
      const body = document.createElement("div"); body.className = "message-body";
      const meta = document.createElement("div"); meta.className = "message-meta";
      const b = document.createElement("b"); b.textContent = name;
      const time = document.createElement("time"); time.textContent = new Date(row.created_at).toLocaleTimeString("id-ID",{hour:"2-digit",minute:"2-digit"});
      const p = document.createElement("p"); p.textContent = row.content;
      meta.append(b,time); body.append(meta,p); el.append(img,body); box.append(el);
    });
    box.scrollTop = box.scrollHeight;
  }
  $("#messageForm").addEventListener("submit", async e => {
    e.preventDefault(); if (!activeRoom) return;
    const input = $("#messageInput"), content = input.value.trim(); if (!content) return;
    input.disabled = true;
    const { error } = await client.from("messages").insert({room_id:activeRoom.id,user_id:user.id,content});
    input.disabled = false;
    if (error) notify(error.message); else input.value = "";
    input.focus();
  });
  $("#refreshChat").addEventListener("click",loadMessages);
  function subscribeRoom() {
    if (roomChannel) client.removeChannel(roomChannel);
    roomChannel = client.channel("chat-"+activeRoom.id)
      .on("postgres_changes",{event:"INSERT",schema:"public",table:"messages",filter:"room_id=eq."+activeRoom.id}, async payload => {
        const {data} = await client.from("messages").select("id,content,created_at,user_id,profiles(username,avatar_url)").eq("id",payload.new.id).single();
        if (data) {
          const box = $("#messages");
          if (box.querySelector(".empty-state")) box.innerHTML = "";
          renderMessagesFromCurrent(data);
        }
      }).subscribe();
    if (watchChannel) client.removeChannel(watchChannel);
    watchChannel = client.channel("watch-"+activeRoom.id)
      .on("postgres_changes",{event:"UPDATE",schema:"public",table:"watch_states",filter:"room_id=eq."+activeRoom.id},payload => applyWatchState(payload.new))
      .on("postgres_changes",{event:"INSERT",schema:"public",table:"watch_states",filter:"room_id=eq."+activeRoom.id},payload => applyWatchState(payload.new))
      .subscribe();
  }
  async function renderMessagesFromCurrent(row) {
    const {data:profileData} = await client.from("profiles").select("username,avatar_url").eq("id",row.user_id).maybeSingle();
    const box = $("#messages");
    const nearBottom = box.scrollHeight - box.scrollTop - box.clientHeight < 80;
    const name = profileData?.username || "Member";
    const el = document.createElement("article"); el.className="message";
    const img=document.createElement("img");img.src=profileData?.avatar_url||"https://api.dicebear.com/9.x/initials/svg?seed="+encodeURIComponent(name);img.alt="";
    const body=document.createElement("div");body.className="message-body";
    const meta=document.createElement("div");meta.className="message-meta";
    const b=document.createElement("b");b.textContent=name;
    const t=document.createElement("time");t.textContent=new Date(row.created_at).toLocaleTimeString("id-ID",{hour:"2-digit",minute:"2-digit"});
    const p=document.createElement("p");p.textContent=row.content;meta.append(b,t);body.append(meta,p);el.append(img,body);box.append(el);
    if(nearBottom)box.scrollTop=box.scrollHeight;
  }
  $("#joinRoomToggle").addEventListener("click", async () => {
    const code = prompt("Masukkan kode undangan private room:");
    if (!code) return;
    const {data,error}=await client.rpc("join_room_by_code",{code:code.trim().toUpperCase()});
    if(error){notify(error.message);return;}
    await loadRooms(); await selectRoom(data);
  });
  $("#createRoomToggle").addEventListener("click", async () => {
    const name = prompt("Nama room (2–40 karakter):"); if (!name) return;
    const visibility = confirm("Jadikan private room? OK = private, Cancel = public") ? "private" : "public";
    const invite_code = visibility === "private" ? randomCode() : null;
    const {data,error} = await client.from("rooms").insert({name:name.trim().slice(0,40),visibility,invite_code,owner_id:user.id,description:"Room komunitas RappsMD."}).select().single();
    if(error){notify(error.message);return;}
    await loadRooms(); await selectRoom(data.id);
    if(visibility==="private") alert("Room berhasil dibuat. Kode undangan: "+invite_code+"\nSimpan dan bagikan kode ini kepada teman.");
  });
  function randomCode(){return Math.random().toString(36).slice(2,6).toUpperCase()+Math.random().toString(36).slice(2,6).toUpperCase();}
  $("#watchPublicBtn").addEventListener("click", async () => {
    const {data,error}=await client.from("rooms").select("id").eq("name","general").eq("visibility","public").maybeSingle();
    if(error||!data){notify("Room nobar publik belum tersedia. Jalankan SQL setup.");return;}
    await selectRoom(data.id); $("#watchPanel").scrollIntoView({behavior:"smooth",block:"center"});
  });
  $("#copyInviteBtn").addEventListener("click", async () => {
    if(!activeRoom)return;
    const value=activeRoom.visibility==="private" ? "Kode room: "+activeRoom.invite_code : location.href+"?room="+activeRoom.id;
    try{await navigator.clipboard.writeText(value);notify("Undangan disalin.");}catch{notify(value);}
  });

  function startPresence(){
    const channel=client.channel("community-presence",{config:{presence:{key:user.id}}});
    channel.on("presence",{event:"sync"},()=>{$("#onlineLabel").textContent=Object.keys(channel.presenceState()).length+" online";});
    channel.subscribe(async status=>{if(status==="SUBSCRIBED")await channel.track({username:profile.username,online_at:new Date().toISOString()});});
  }
  function notify(message){$("#watchStatus").textContent=message;setTimeout(()=>{if($("#watchStatus").textContent===message)$("#watchStatus").textContent="";},5000);}
  function escapeHtml(s){return String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}

  // YouTube IFrame API: only video IDs are accepted; arbitrary embed URLs are never injected.
  window.onYouTubeIframeAPIReady = () => { playerReady = true; };
  const ytScript=document.createElement("script");ytScript.src="https://www.youtube.com/iframe_api";document.head.append(ytScript);
  function extractVideoId(value){
    try{const u=new URL(value);let id="";
      if(u.hostname==="youtu.be")id=u.pathname.slice(1);
      else if(u.hostname.endsWith("youtube.com"))id=u.searchParams.get("v")||u.pathname.split("/").filter(Boolean).pop();
      return /^[a-zA-Z0-9_-]{11}$/.test(id)?id:null;
    }catch{return null;}
  }
  function createPlayer(videoId,startAt=0,playing=false){
    currentVideoId=videoId;$("#videoPlaceholder").hidden=true;
    if(player){try{player.destroy();}catch{}}
    const target=document.createElement("div");target.id="yt-player";$("#youtubePlayer").replaceChildren(target);
    const wait=setInterval(()=>{
      if(!window.YT?.Player){return;}
      clearInterval(wait);
      player=new YT.Player("yt-player",{videoId,playerVars:{start:Math.floor(startAt),rel:0,playsinline:1,controls:activeRoom?.owner_id===user?.id?1:0},events:{
        onReady:()=>{if(playing)player.playVideo();else player.pauseVideo();},
        onStateChange:e=>{if(applyingRemote)return;if(e.data===YT.PlayerState.PLAYING||e.data===YT.PlayerState.PAUSED)pushWatchState();}
      }});
    },250);
    setTimeout(()=>clearInterval(wait),15000);
  }
  $("#videoForm").addEventListener("submit",async e=>{
    e.preventDefault();if(!activeRoom)return;
    const id=extractVideoId($("#youtubeUrl").value.trim());
    if(!id){notify("Link YouTube tidak valid. Masukkan URL video YouTube.");return;}
    if(activeRoom.owner_id!==user.id){notify("Hanya host room yang dapat mengganti video.");return;}
    if(!playerReady&&!window.YT?.Player){notify("YouTube Player sedang dimuat. Coba lagi sebentar.");return;}
    createPlayer(id,0,true);
    const {error}=await client.from("watch_states").upsert({room_id:activeRoom.id,video_id:id,current_time:0,is_playing:true,updated_by:user.id,updated_at:new Date().toISOString()});
    if(error)notify(error.message);else $("#watchStatus").textContent="Video dipilih oleh "+profile.username;
  });
  async function loadWatchState(){
    const {data,error}=await client.from("watch_states").select("*").eq("room_id",activeRoom.id).maybeSingle();
    if(error){notify(error.message);return;}
    if(data?.video_id){createPlayer(data.video_id,data.current_time,data.is_playing);$("#watchStatus").textContent="Video tersinkronisasi."; }
    else {$("#youtubePlayer").innerHTML="";$("#videoPlaceholder").hidden=false;currentVideoId="";}
  }
  function applyWatchState(state){
    if(!state)return;
    if(state.video_id && state.video_id!==currentVideoId){createPlayer(state.video_id,state.current_time,state.is_playing);return;}
    if(!player?.getCurrentTime)return;
    applyingRemote=true;
    try{
      const drift=Math.abs(player.getCurrentTime()-state.current_time);
      if(drift>3)player.seekTo(state.current_time,true);
      if(state.is_playing)player.playVideo();else player.pauseVideo();
    }catch{}
    setTimeout(()=>applyingRemote=false,700);
  }
  async function pushWatchState(){
    if(!activeRoom||activeRoom.owner_id!==user.id||!player?.getCurrentTime||applyingRemote)return;
    const state={room_id:activeRoom.id,video_id:currentVideoId,current_time:player.getCurrentTime(),is_playing:player.getPlayerState()===1,updated_by:user.id,updated_at:new Date().toISOString()};
    const {error}=await client.from("watch_states").upsert(state);
    if(error)notify(error.message);
  }
  setInterval(()=>{
    if(!activeRoom||activeRoom.owner_id!==user.id||!player?.getCurrentTime||!currentVideoId||applyingRemote)return;
    const state={room_id:activeRoom.id,video_id:currentVideoId,current_time:player.getCurrentTime(),is_playing:player.getPlayerState()===1,updated_by:user.id,updated_at:new Date().toISOString()};
    client.from("watch_states").upsert(state).then(({error})=>{if(error)console.warn(error.message);});
  },8000);
  $("#themeToggle").addEventListener("click",()=>document.body.classList.toggle("light-theme"));
  const menuToggle=document.querySelector(".menu-toggle"),nav=document.querySelector(".main-nav");
  menuToggle?.addEventListener("click",()=>{nav.classList.toggle("open");menuToggle.setAttribute("aria-expanded",nav.classList.contains("open"));});
})();