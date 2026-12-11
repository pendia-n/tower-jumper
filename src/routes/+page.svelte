<script>
  import { onMount } from 'svelte';
  import { TowerWorld } from '#lib/TowerWorld.js';

  let { data } = $props();
  let canvas = $state();
  let world = $state();
  let mode = $state('menu');
  let lastRun = $state('practice');
  let paused = $state(false);
  let settings = $state(false);
  let language = $state('en');
  let volume = $state(0.38);
  let musicOn = $state(true);
  let audio = $state();
  let level = $state(1);
  let distance = $state(0);
  let message = $state('');
  let traversal = $state('Run');
  let runId = $state('');
  let earned=$state(0),rewardMessage=$state('');
  let frames=[],rewardSeq=0,rewardBusy=false,rewardRetry;
  function recordFrames(batch){if(lastRun!=='endless')return;frames.push(...batch);flushFrames()}
  async function flushFrames(){
    if(rewardBusy||!frames.length||!runId)return;
    rewardBusy=true;const id=runId,chunk=frames.slice(0,300),seq=rewardSeq+1;
    try{const response=await fetch('/api/economy/advance',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({runId:id,seq,frames:chunk}),signal:AbortSignal.timeout(15000)});const result=await response.json().catch(()=>({}));if(id!==runId)return;if(response.ok){frames.splice(0,chunk.length);rewardSeq=seq;if(result.earned>earned){rewardMessage='+'+(result.earned-earned)+' tokens credited · '+result.cleared+' rounds cleared';earned=result.earned}}else{rewardMessage=result.error==='run-too-fast'?'Verifying progress…':'Reward verification pending. Progress will retry.'}}catch{if(id===runId)rewardMessage='Reward connection interrupted. Retrying…'}finally{rewardBusy=false;if(id===runId&&frames.length){clearTimeout(rewardRetry);rewardRetry=setTimeout(flushFrames,1000)}}
  }
  let raf = $state();

  const languages = [['en','English'],['zh','中文'],['ja','日本語'],['tr','Türkçe'],['fr','Français'],['de','Deutsch'],['es','Español'],['el','Ελληνικά']];
  const copy = {
    en:{tag:'VERTICAL EXPEDITION',title:'UPWARD,\nINTO THE WEATHER',body:'A rooftop route that keeps unfolding. Read the next ledge, commit to the jump, and keep climbing.',practice:'Practice route',endless:'Endless climb · 10 tokens',settings:'Settings',language:'Language',music:'Music',volume:'Volume',pause:'Pause',resume:'Resume',again:'Restart climb',menu:'Return to menu',distance:'METRES',level:'ROUTE',jump:'WASD / ARROWS MOVE · SPACE ×3 JUMP · SHIFT RUN · F DASH',fell:'You missed the ledge. The climb is over.',practiceDone:'Practice destination reached.',entry:'Endless runs cost 10 tokens. Earn 5 tokens every 25 completed rounds in the same run.'},
    zh:{tag:'垂直远征',title:'向上，\n进入风暴',body:'屋顶路线不断延伸。看准下一处平台，起跳并继续攀登。',practice:'练习路线',endless:'无尽攀登 · 10代币',settings:'设置',language:'语言',music:'音乐',volume:'音量',pause:'暂停',resume:'继续',again:'重新攀登',menu:'返回菜单',distance:'米',level:'路线',jump:'空格 / 点击跳跃 · A/D 或方向键转向',fell:'你错过了平台，攀登结束。',practiceDone:'已到达练习终点。',entry:'无尽模式每次10代币；同一局每完成25轮获得5代币。'},
    ja:{tag:'垂直遠征',title:'上へ、\n嵐の中へ',body:'屋上の道は続いていく。次の足場を見極め、跳んで登り続けよう。',practice:'練習ルート',endless:'エンドレス登攀 · 10トークン',settings:'設定',language:'言語',music:'音楽',volume:'音量',pause:'一時停止',resume:'再開',again:'登攀を再開',menu:'メニューへ',distance:'メートル',level:'ルート',jump:'SPACE / タップでジャンプ · A/D または矢印で移動',fell:'足場を逃した。登攀終了。',practiceDone:'練習の目的地に到着。',entry:'参加費10トークン。同じゲームで25ラウンド突破ごとに5トークン。'},
    tr:{tag:'DİKEY SEFER',title:'YUKARI,\nFIRTINAYA DOĞRU',body:'Çatı rotası uzayıp gidiyor. Bir sonraki çıkıntıyı gör, atla ve tırmanmaya devam et.',practice:'Antrenman rotası',endless:'Sonsuz tırmanış · 10 jeton',settings:'Ayarlar',language:'Dil',music:'Müzik',volume:'Ses',pause:'Duraklat',resume:'Devam et',again:'Yeniden tırman',menu:'Menüye dön',distance:'METRE',level:'ROTA',jump:'SPACE / DOKUN: ZIPLA · A/D VEYA OKLAR: YÖNLENDİR',fell:'Çıkıntıyı kaçırdın. Tırmanış bitti.',practiceDone:'Antrenman hedefine ulaştın.',entry:'Sonsuz koşu 10 jeton. Aynı oyunda her 25 tur için 5 jeton kazan.'},
    fr:{tag:'EXPÉDITION VERTICALE',title:'VERS LE HAUT,\nDANS LES NUAGES',body:'La route sur les toits se déploie sans fin. Visez le prochain rebord et continuez.',practice:'Parcours d’entraînement',endless:'Ascension sans fin · 10 jetons',settings:'Réglages',language:'Langue',music:'Musique',volume:'Volume',pause:'Pause',resume:'Reprendre',again:'Recommencer',menu:'Menu',distance:'MÈTRES',level:'PARCOURS',jump:'ESPACE / TOUCHE POUR SAUTER · A/D OU FLÈCHES POUR DIRIGER',fell:'Vous avez manqué le rebord. Fin de l’ascension.',practiceDone:'Destination d’entraînement atteinte.',entry:'Entrée : 10 jetons. Gagnez 5 jetons tous les 25 tours terminés dans la même partie.'},
    de:{tag:'VERTIKALE EXPEDITION',title:'HINAUF,\nINS WETTER',body:'Der Weg über die Dächer entfaltet sich weiter. Triff den nächsten Vorsprung und klettere.',practice:'Übungsroute',endless:'Endloser Aufstieg · 10 Token',settings:'Einstellungen',language:'Sprache',music:'Musik',volume:'Lautstärke',pause:'Pause',resume:'Weiter',again:'Aufstieg neu starten',menu:'Zum Menü',distance:'METER',level:'ROUTE',jump:'LEERTASTE / TIPpen: SPRINGEN · A/D ODER PFEILE: STEUERN',fell:'Vorsprung verfehlt. Der Aufstieg ist vorbei.',practiceDone:'Übungsziel erreicht.',entry:'Eintritt: 10 Token. Je 25 abgeschlossene Runden im selben Lauf erhältst du 5 Token.'},
    es:{tag:'EXPEDICIÓN VERTICAL',title:'HACIA ARRIBA,\nENTRE NUBES',body:'La ruta de azoteas continúa. Calcula el siguiente salto y sigue subiendo.',practice:'Ruta de práctica',endless:'Ascenso infinito · 10 fichas',settings:'Ajustes',language:'Idioma',music:'Música',volume:'Volumen',pause:'Pausa',resume:'Reanudar',again:'Reiniciar ascenso',menu:'Menú',distance:'METROS',level:'RUTA',jump:'ESPACIO / TOCAR PARA SALTAR · A/D O FLECHAS PARA GIRAR',fell:'No alcanzaste la cornisa. Fin del ascenso.',practiceDone:'Destino de práctica alcanzado.',entry:'Entrada: 10 fichas. Gana 5 fichas cada 25 rondas completadas en la misma partida.'},
    el:{tag:'ΚΑΘΕΤΗ ΑΠΟΣΤΟΛΗ',title:'ΠΡΟΣ ΤΑ ΠΑΝΩ,\nΜΕΣΑ ΣΤΟΝ ΚΑΙΡΟ',body:'Η διαδρομή στις στέγες συνεχίζεται. Στόχευσε το επόμενο περβάζι και ανέβα.',practice:'Διαδρομή εξάσκησης',endless:'Ατελείωτη ανάβαση · 10 μάρκες',settings:'Ρυθμίσεις',language:'Γλώσσα',music:'Μουσική',volume:'Ένταση',pause:'Παύση',resume:'Συνέχεια',again:'Νέα ανάβαση',menu:'Μενού',distance:'ΜΕΤΡΑ',level:'ΔΙΑΔΡΟΜΗ',jump:'SPACE / ΑΓΓΙΓΜΑ ΓΙΑ ΑΛΜΑ · A/D Ή ΒΕΛΗ ΓΙΑ ΣΤΡΟΦΗ',fell:'Έχασες το περβάζι. Η ανάβαση τελείωσε.',practiceDone:'Έφτασες στον προορισμό εξάσκησης.',entry:'Είσοδος 10 μάρκες. Κέρδισε 5 μάρκες ανά 25 ολοκληρωμένους γύρους στο ίδιο παιχνίδι.'}
  };
  let t = $derived(copy[language] || copy.en);

  async function start(next) {
    if(!window.confirm('Fictional parkour only. Never replicate these jumps between real towers or buildings.'))return;
    lastRun = next;
    mode = next;
    paused = false;
    message = '';earned=0;rewardMessage='';frames=[];rewardSeq=0;clearTimeout(rewardRetry);
    if (next === 'endless') {
      runId = crypto.randomUUID();
      const response = await fetch('/api/economy/entry', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ runId }) });
      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        message = data.error || 'Could not reserve the 10-token entry.';
        mode = 'menu';
        return;
      }
    }
    world?.dispose();
    world = new TowerWorld(canvas, { endless: next === 'endless', onFrames:recordFrames,onUpdate: state => { level = state.level; distance = state.distance; traversal=state.action||'Run'; }, onEnd: result => { mode = 'result'; message = result === 'destination' ? t.practiceDone : t.fell; } });
    world.start();
    if (musicOn) { audio ??= new Audio('/Jump_Into_The_Light.mp3'); audio.loop = true; audio.volume = volume; audio.playbackRate = 1; audio.play().catch(() => {}); }
  }
  function togglePause() { if (!['endless','practice'].includes(mode) || paused) return; paused = true; world?.pause(); audio?.pause(); }
  function resume() { paused = false; world?.resume(); if (musicOn) audio?.play().catch(() => {}); }
  function toggleMusic() { musicOn = !musicOn; if (musicOn) audio?.play().catch(() => {}); else audio?.pause(); }

  onMount(() => {
    const key = e => { if (e.code === 'Space') { e.preventDefault(); if (mode === 'practice' || mode === 'endless') world?.jump(); } if (e.code === 'Escape' || e.code === 'KeyP') togglePause(); };
    window.addEventListener('keydown', key);
    return () => { window.removeEventListener('keydown', key); cancelAnimationFrame(raf);clearTimeout(rewardRetry); world?.dispose(); audio?.pause(); };
  });
</script>

<svelte:head><title>Tower Jumper — Balagan</title><meta name="description" content="A rooftop parkour climb above the clouds."/><link rel="icon" href="/tower.svg" type="image/svg+xml"/></svelte:head>

<main class="app" lang={language}>
  <header><a class="brand" href="https://balagan.live"><img src="/tower.svg" alt=""/><span>TOWER<br/>JUMPER</span></a><span class="edition">ROOFTOP ROUTES / NO. 01</span><div class="head-actions"><a class="hub-link" href="https://balagan.live/">← Balagan</a><a class="sign-in" href="/auth/start?next=%2F" data-sveltekit-reload data-sveltekit-preload-data="off" data-sveltekit-preload-code="off">{data.user ? 'SIGNED IN · '+data.user.username : 'BALAGAN SIGN IN ↗'}</a><button class="settings" onclick={() => settings = !settings}>{t.settings} <span>＋</span></button></div></header>
  <section class="stage">
    <canvas bind:this={canvas} aria-label="Three dimensional rooftop parkour course" onpointerdown={() => mode !== 'menu' && world?.jump()} onpointermove={e => { if(e.buttons)world?.steer((e.clientX-window.innerWidth/2)/window.innerWidth); }}></canvas>
    <div class="grain"></div>
    {#if mode === 'menu'}<div class="intro"><p class="eyebrow">{t.tag} <span>— 01</span></p><h1>{t.title}</h1><p>{t.body}</p><div class="buttons"><button class="hot" onclick={() => start('practice')}>{t.practice}<b>→</b></button><button onclick={() => start('endless')}>{t.endless}<b>↗</b></button></div><small>{message || t.entry}</small></div>{/if}
    {#if mode === 'practice' || mode === 'endless'}<div class="run-stats"><span><small>{t.level}</small><b>{String(level).padStart(2,'0')}</b></span><span><small>{t.distance}</small><b>{distance} m</b></span></div><div class="jump-hint">{rewardMessage || traversal+' · WASD move · Space ×3 jump/vault · Ctrl slide · E cable / wall-run · bridge: jump open gaps · stairs: steer left/right on narrow treads · F dash · hold forward on crossings'}{#if lastRun==='endless'} · {earned} tokens earned{/if}</div><div class="touch"><button onpointerdown={() => world.touchX=-1} onpointerup={() => world.touchX=0} onpointercancel={() => world.touchX=0}>←</button><button onpointerdown={() => world.touchForward=1} onpointerup={() => world.touchForward=0} onpointercancel={() => world.touchForward=0}>↑</button><button onpointerdown={() => world.touchX=1} onpointerup={() => world.touchX=0} onpointercancel={() => world.touchX=0}>→</button><button onpointerdown={() => {world.touchJump=true;world.jump()}} onpointerup={() => world.touchJump=false}>Jump</button><button onclick={() => world?.dash()}>Dash</button><button onpointerdown={() => world.touchSlide=true} onpointerup={() => world.touchSlide=false} onpointercancel={() => world.touchSlide=false}>Slide</button><button onpointerdown={() => world.touchTraverse=true} onpointerup={() => world.touchTraverse=false} onpointercancel={() => world.touchTraverse=false}>Traverse</button></div>{#if mode === 'endless' || mode === 'practice'}<button class="pause" onclick={togglePause}>Ⅱ {t.pause}</button>{/if}{/if}
    {#if mode === 'result' || paused}<div class="scrim"><div class="result"><p class="eyebrow">{mode === 'result' ? 'ROUTE CLOSED' : 'CLIMB HELD'}</p><h2>{paused ? t.pause : message}</h2><p>{t.entry}</p>{#if lastRun==='endless'}<p>{earned} tokens credited. {rewardMessage}</p>{/if}{#if paused}<button class="hot" onclick={resume}>{t.resume}</button>{:else}<button class="hot" onclick={() => start(lastRun)}>{t.again}</button><button onclick={() => mode = 'menu'}>{t.menu}</button>{/if}</div></div>{/if}
    {#if settings}<div class="scrim"><div class="settings-card"><button class="close" onclick={() => settings = false}>×</button><p class="eyebrow">PREFERENCES</p><h2>{t.settings}</h2><label>{t.language}<select bind:value={language}>{#each languages as [code,name]}<option value={code}>{name}</option>{/each}</select></label><label>{t.volume}<input type="range" min="0" max="1" step="0.01" bind:value={volume} oninput={() => { if(audio)audio.volume=volume; }}/></label><button onclick={toggleMusic}>♫ {t.music}: {musicOn ? 'ON' : 'OFF'}</button></div></div>{/if}
    <div class="corner-note"><span>BUILDING HEIGHT</span><strong>∞</strong></div>
  </section>
  <footer><span>TOWER JUMPER / CITY ABOVE THE WEATHER</span><span>MOVE WITH THE ROOF. COMMIT TO THE GAP.</span></footer>
</main>

<style>
  @import url('https://fonts.googleapis.com/css2?family=DM+Mono:wght@400;500&family=Manrope:wght@400;500;600;700;800&display=swap');
.grain{display:none!important}.app{background:#eee9df!important;color:#343a43!important}.brand{color:#343a43!important}header,footer{border-color:#b9b2a6!important}.edition,footer{color:#6b6a65!important}.intro{background:#f5efe5e8;padding:22px;border:1px solid #827a6b;box-shadow:5px 5px 0 #84766330}.intro>p:not(.eyebrow){color:#53545a!important}.intro h1{font-family:Georgia,serif!important;letter-spacing:-.06em!important}.eyebrow{color:#ae5d35!important}.stage{border-color:#847e74!important;box-shadow:0 12px 35px #6b635b30!important}.intro small{color:#605b53!important}.corner-note{display:none!important}


  :global(*){box-sizing:border-box} :global(body){margin:0;background:#11171b;color:#f2eee7;font-family:Manrope,system-ui,sans-serif}.app{min-height:100vh;padding:0 3vw;background:radial-gradient(ellipse at 70% 45%,#34424a,#172024 52%,#11171b 85%)}header,footer{max-width:1600px;margin:auto;height:74px;display:flex;align-items:center;justify-content:space-between;border-bottom:1px solid #6b7779}.head-actions{display:flex;align-items:center;gap:10px}.sign-in{color:#f4d0a2;text-decoration:none;border:1px solid #596961;padding:11px 13px;font:500 9px 'DM Mono';letter-spacing:.12em}.brand{display:flex;align-items:center;gap:12px;color:#f2eee7;text-decoration:none;font-weight:800;font-size:12px;line-height:1.04;letter-spacing:.18em}.brand img{width:44px;height:44px;object-fit:contain}.edition,.eyebrow,footer,.run-stats small,.corner-note{font:500 10px 'DM Mono',monospace;letter-spacing:.16em;color:#aab8b6}.settings,.settings-card button,.result button{border:1px solid #77867e;background:#263137;color:#f3eee6;padding:11px 16px;cursor:pointer}.settings span{color:#e2a56f;font-size:20px;margin-left:10px}.stage{height:min(78vh,810px);min-height:540px;max-width:1600px;margin:22px auto 0;position:relative;overflow:hidden;border:1px solid #71807a;background:linear-gradient(#64747a,#c7a77e 65%,#332c29);box-shadow:0 35px 100px #0008}.stage canvas{width:100%;height:100%;display:block}.grain{pointer-events:none;position:absolute;inset:0;background:linear-gradient(90deg,#10171bcc 0%,#10171b8c 34%,transparent 69%),linear-gradient(0deg,#11171b94,transparent 35%,#11171b22);}.intro{position:absolute;left:6%;top:10%;width:min(440px,45%);pointer-events:none}.intro>*{pointer-events:auto}.eyebrow{color:#f2b77f}.eyebrow span{color:#89989a}.intro h1{font-size:clamp(50px,7vw,100px);line-height:.86;letter-spacing:-.08em;white-space:pre-line;margin:24px 0 20px;max-width:8ch}.intro>p:not(.eyebrow){color:#d5d4cb;line-height:1.8;font-size:14px;max-width:38ch}.buttons{display:grid;gap:8px;margin-top:27px}.buttons button,.result button{display:flex;justify-content:space-between;align-items:center;gap:32px;min-height:51px;padding:0 17px;border:1px solid #82918a;background:#26343a;color:white;font:700 13px Manrope;cursor:pointer}.buttons button b{font-size:19px;color:#e8a56e}.buttons .hot,.result .hot{background:#e8a56e;color:#1b201e;border-color:#ffc18d}.buttons .hot b{color:#1b201e}.intro small{display:block;color:#aab4af;font:10px/1.7 'DM Mono';margin-top:16px;max-width:42ch}.corner-note{position:absolute;right:24px;bottom:22px;display:grid;text-align:right}.corner-note strong{font:700 50px/1 Manrope;color:#f1d0a6}.run-stats{position:absolute;left:24px;top:24px;display:flex;gap:10px}.run-stats span{display:grid;gap:4px;padding:11px 15px;background:#172328d9;border:1px solid #82918a}.run-stats b{font-size:20px}.jump-hint{position:absolute;bottom:20px;left:50%;transform:translateX(-50%);background:#172328cc;padding:10px 14px;font:10px 'DM Mono';color:#f4eee6}.pause{position:absolute;right:18px;top:18px;background:#172328dd;border:1px solid #89958d;color:white;padding:11px 14px;cursor:pointer}.touch{display:none}.scrim{position:absolute;inset:0;background:#0c1415a8;display:grid;place-items:center;padding:20px}.result,.settings-card{position:relative;width:min(450px,100%);background:#172328f4;border:1px solid #87958a;padding:34px;box-shadow:0 30px 90px #0009}.result h2,.settings-card h2{font-size:34px;line-height:1.05;margin:12px 0}.result p:not(.eyebrow){font-size:13px;color:#bac4be;line-height:1.6}.result button{width:100%;margin-top:9px}.settings-card label{display:grid;gap:9px;margin:18px 0;font-size:13px;color:#cbd2cc}.settings-card select{padding:10px;background:#0f191d;color:white;border:1px solid #82918a}.settings-card input{accent-color:#e8a56e;width:100%}.settings-card button:not(.close){width:100%;margin-top:8px}.close{position:absolute;right:14px;top:12px;font-size:24px;padding:2px 8px!important}footer{height:52px;border:0;color:#7f8e8f;font-size:9px}@media(max-width:720px){.app{padding:0 12px}header{height:62px}.edition{display:none}.head-actions{gap:4px}.sign-in{font-size:7px;padding:9px 5px}.settings{padding:9px 8px}.stage{height:calc(100dvh - 135px);min-height:520px;margin-top:12px}.intro{left:7%;top:7%;width:86%}.intro h1{font-size:clamp(50px,15vw,80px)}.grain{background:linear-gradient(90deg,#10171bc9,#10171b59 75%),linear-gradient(0deg,#11171b70,transparent)}.corner-note{right:12px;bottom:72px}.jump-hint{bottom:15px;width:max-content;max-width:90%;font-size:8px}.touch{display:flex;gap:8px;position:absolute;bottom:62px;left:50%;transform:translateX(-50%)}.touch button{width:54px;height:48px;border:1px solid #aeb8af;background:#172328d9;color:white;border-radius:4px;font-size:20px}.run-stats{left:10px;top:10px}.run-stats span{padding:8px 10px}.pause{right:10px;top:10px}footer{font-size:7px}}

header{background:#263b4a!important;padding:0 16px;border-color:#dc9a65!important}.brand{color:#fff3df!important}.edition{color:#dac6a8!important}.hub-link{color:#fff3df;text-decoration:none;font-size:12px}.intro{container-type:inline-size}.intro h1{font-size:clamp(34px,17cqw,74px)!important;letter-spacing:-.055em!important;max-width:100%;overflow-wrap:normal}.head-actions{flex-wrap:wrap}@media(max-width:480px){header{padding:0 7px}.brand{gap:5px;font-size:9px}.brand img{width:30px}.hub-link{font-size:10px}}
.touch{flex-wrap:wrap;max-width:95%}.touch button{font-size:12px;width:auto;min-width:43px}.jump-hint{max-width:90%;width:max-content;white-space:normal;text-align:center}.intro small{font-size:10px}</style>
