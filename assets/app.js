(function(){
  var $=function(s,r){return (r||document).querySelector(s)};
  var $$=function(s,r){return Array.prototype.slice.call((r||document).querySelectorAll(s))};

  /* ---------- меню ---------- */
  var bar=$('.navbar'),tog=$('#menu-toggle');
  if(tog)tog.addEventListener('click',function(){
    var o=bar.classList.toggle('open');tog.setAttribute('aria-expanded',o?'true':'false');
  });
  $$('.sub-toggle').forEach(function(b){b.addEventListener('click',function(){
    var li=b.parentNode,o=li.classList.toggle('expanded');b.setAttribute('aria-expanded',o?'true':'false');
  })});

  var reduce=window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- слайдер: листается свайпом, мышью, стрелками, точками ---------- */
  var slider=$('.slider');
  if(slider){
    var track=$('.slides',slider),slides=$$('.slide',slider),dots=$$('.dots button',slider),prog=$('.prog',slider);
    var cur=0,raf=0,dragging=false,moved=false,sx=0,sl=0,sid=null;
    var w=function(){return track.clientWidth||1};
    var goTo=function(i){i=(i+slides.length)%slides.length;track.scrollTo({left:i*w(),behavior:reduce?'auto':'smooth'})};
    var restart=function(){if(!prog)return;prog.classList.remove('run');void prog.offsetWidth;prog.classList.add('run')};
    var mark=function(i,anim){
      cur=i;
      slides.forEach(function(s,k){s.classList.toggle('on',k===i);s.setAttribute('aria-hidden',k===i?'false':'true');if(k!==i)s.classList.remove('anim-in')});
      dots.forEach(function(d,k){d.setAttribute('aria-current',k===i?'true':'false')});
      if(anim)slides[i].classList.add('anim-in');
    };
    track.addEventListener('scroll',function(){
      if(raf)return;
      raf=requestAnimationFrame(function(){
        raf=0;var i=Math.max(0,Math.min(slides.length-1,Math.round(track.scrollLeft/w())));
        if(i!==cur){mark(i,true);restart()}
      });
    },{passive:true});
    dots.forEach(function(d,k){d.addEventListener('click',function(){goTo(k)})});
    var pv=$('.arrow.prev',slider),nx=$('.arrow.next',slider);
    if(pv)pv.addEventListener('click',function(){goTo(cur-1)});
    if(nx)nx.addEventListener('click',function(){goTo(cur+1)});
    if(prog)prog.addEventListener('animationend',function(){goTo(cur+1)});
    /* мышь: перетаскивание */
    track.addEventListener('pointerdown',function(e){
      if(e.pointerType!=='mouse'||e.button!==0)return;
      dragging=true;moved=false;sx=e.clientX;sl=track.scrollLeft;sid=e.pointerId;slider.classList.add('holding');
    });
    track.addEventListener('pointermove',function(e){
      if(!dragging||e.pointerId!==sid)return;
      var dx=e.clientX-sx;
      if(!moved&&Math.abs(dx)>5){moved=true;track.classList.add('dragging');try{track.setPointerCapture(sid)}catch(_){}}
      if(moved)track.scrollLeft=sl-dx;
    });
    var endDrag=function(e){
      if(!dragging)return;dragging=false;slider.classList.remove('holding');
      if(!moved)return;
      var dx=e.clientX-sx;track.classList.remove('dragging');
      var t=cur;if(dx<-60)t=Math.min(cur+1,slides.length-1);else if(dx>60)t=Math.max(cur-1,0);
      track.scrollTo({left:t*w(),behavior:reduce?'auto':'smooth'});
      try{track.releasePointerCapture(sid)}catch(_){}
    };
    track.addEventListener('pointerup',endDrag);track.addEventListener('pointercancel',endDrag);
    track.addEventListener('click',function(e){if(moved){e.preventDefault();e.stopPropagation();moved=false}},true);
    /* касание: на время жеста ставим автопрокрутку на паузу */
    track.addEventListener('touchstart',function(){slider.classList.add('holding')},{passive:true});
    var rel=function(){setTimeout(function(){slider.classList.remove('holding')},1200)};
    track.addEventListener('touchend',rel,{passive:true});track.addEventListener('touchcancel',rel,{passive:true});
    window.addEventListener('resize',function(){track.scrollLeft=cur*w()});
    mark(0,false);restart();
  }

  /* ---------- звонок: если телефон не открывается (страница во встроенном окне), показываем номер ---------- */
  var cdlg=$('#call-dialog');
  if(cdlg){
    var embedded=false;try{embedded=window.self!==window.top}catch(_){embedded=true}
    $$('a[href^="tel:"]').forEach(function(a){
      if(cdlg.contains(a))return;
      a.addEventListener('click',function(e){
        if(!embedded)return;
        e.preventDefault();if(cdlg.showModal&&!cdlg.open)cdlg.showModal();
      });
    });
    $$('[data-close]',cdlg).forEach(function(b){b.addEventListener('click',function(){cdlg.close()})});
    cdlg.addEventListener('click',function(e){if(e.target===cdlg)cdlg.close()});
    var cc=$('#call-copy'),cm=$('#call-msg');
    if(cc)cc.addEventListener('click',function(){
      var n=$('.call-num',cdlg).textContent;
      if(navigator.clipboard&&navigator.clipboard.writeText){navigator.clipboard.writeText(n).then(function(){cm.textContent='Номер скопирован.'},function(){cm.textContent='Номер: '+n})}
      else cm.textContent='Номер: '+n;
    });
  }

  /* ---------- плавное появление блоков при прокрутке ---------- */
  if('IntersectionObserver' in window&&!reduce){
    document.documentElement.classList.add('anim');
    var sel='.cards>*,.steps>li,.sec-title,.facts-box,.prose>*,.checks li,.gallery>*,.slot-grid>*,.form-box,.faq details,.cinfo>div,.tbl-wrap,.reqs,.side,.content>div,.cta .wrap>div,.foot-grid>div,.facts,.contact-grid>*';
    var io=new IntersectionObserver(function(es){es.forEach(function(en){if(en.isIntersecting){en.target.classList.add('in');io.unobserve(en.target)}})},{threshold:.12,rootMargin:'0px 0px -6% 0px'});
    var vh=window.innerHeight||800;
    $$(sel).forEach(function(el){
      var par=el.parentNode;par._rv=par._rv||0;el.style.setProperty('--d',Math.min(par._rv,6));par._rv++;
      el.classList.add('reveal');
      if(el.getBoundingClientRect().top<vh*0.92)el.classList.add('in');else io.observe(el);
    });
  }
})();

/* Слайды с фото: если файл img/slide-N.jpg существует, включаем затемнение под текст */
(function () {
  document.querySelectorAll('.slide').forEach(function (slide) {
    var m = /url\(([^)]+)\)/.exec(slide.getAttribute('style') || '');
    if (!m) return;
    var src = m[1].replace(/["']/g, '').replace(/^\.\.\//, ''); // в CSS путь считается от assets/, для страницы убираем ../
    var img = new Image();
    img.onload = function () { slide.classList.add('has-img'); };
    img.src = src;
  });
})();

/* Сколько лет компании: считается сам от даты регистрации 22.02.2007 */
(function () {
  var FY = 2007, FM = 2, FD = 22; // год, месяц, день регистрации
  var now = new Date();
  var y = now.getFullYear() - FY;
  var m = now.getMonth() + 1, d = now.getDate();
  if (m < FM || (m === FM && d < FD)) y--;
  var m10 = y % 10, m100 = y % 100;
  var w = (m10 === 1 && m100 !== 11) ? 'год'
        : (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) ? 'года' : 'лет';
  document.querySelectorAll('[data-years-full]').forEach(function (el) {
    el.textContent = y + ' ' + w;
  });
})();

/* ---------- Форма обратной связи ----------
   1) Основной способ: скрипт send.php на хостинге отправляет письмо (с вложением) на MAIL_TO.
   2) Запасной способ (если send.php недоступен, например на GitHub Pages): открывается письмо
      в почтовой программе посетителя, файл при этом нужно приложить вручную.
   Адрес получателя для запасного способа задаётся здесь; для основного - в самом send.php. */
(function () {
  var MAIL_TO = 'info@mon.by';
  var ENDPOINT = 'send.php';
  var MAX_SIZE = 5 * 1024 * 1024;
  var EXT = /\.(pdf|jpe?g|png|docx?|xlsx?)$/i;

  var dlg = document.getElementById('form-dialog');
  document.querySelectorAll('[data-open-form]').forEach(function (b) {
    b.addEventListener('click', function () {
      var nav = document.getElementById('navbar');
      if (nav) nav.classList.remove('open');
      if (dlg && dlg.showModal && !dlg.open) dlg.showModal();
    });
  });
  if (dlg) {
    dlg.querySelectorAll('[data-close]').forEach(function (b) {
      b.addEventListener('click', function () { dlg.close(); });
    });
    dlg.addEventListener('click', function (e) { if (e.target === dlg) dlg.close(); });
  }

  document.querySelectorAll('form[data-feedback]').forEach(function (f) {
    var st = f.querySelector('.fstatus');
    var btn = f.querySelector('[type=submit]');
    var fileEl = f.querySelector('[name=ffile]');
    var say = function (t) { st.textContent = t; };
    var val = function (n) { return (f.querySelector('[name=' + n + ']').value || '').trim(); };

    if (fileEl) {
      fileEl.addEventListener('change', function () {
        var fl = fileEl.files[0];
        if (!fl) { say(''); return; }
        if (fl.size > MAX_SIZE) { fileEl.value = ''; say('Файл больше 5 МБ. Выберите файл поменьше.'); }
        else if (!EXT.test(fl.name)) { fileEl.value = ''; say('Этот тип файла не подходит. Допустимы PDF, JPG, PNG, Word и Excel.'); }
        else say('');
      });
    }

    function fallback() {
      var fl = fileEl && fileEl.files[0];
      var body = 'Имя: ' + val('fname') + '\nТелефон или e-mail: ' + val('fcontact') +
                 '\n\nСообщение:\n' + val('fmsg') +
                 '\n\n(отправлено со страницы ' + location.pathname.split('/').pop() + ')';
      window.location.href = 'mailto:' + MAIL_TO + '?subject=' + encodeURIComponent('Сообщение с сайта МонПроект') +
                             '&body=' + encodeURIComponent(body);
      say('Автоматическая отправка сейчас недоступна, поэтому мы открыли письмо в вашей почтовой программе. ' +
          'Нажмите «Отправить»' + (fl ? ' и приложите файл «' + fl.name + '» к письму вручную' : '') +
          '. Если письмо не открылось, напишите нам на ' + MAIL_TO + '.');
    }
    var cb = document.createElement('button');
      cb.type = 'button'; cb.className = 'btn'; cb.textContent = 'Скопировать сообщение';
      cb.style.marginTop = '10px'; cb.style.display = 'block';
      cb.addEventListener('click', function () {
        var txt = 'Кому: ' + MAIL_TO + '\n\n' + body;
        var done = function () { cb.textContent = 'Скопировано. Вставьте в письмо на ' + MAIL_TO; };
        if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(txt).then(done, function () { cb.textContent = 'Не удалось скопировать'; });
        else { var ta = document.createElement('textarea'); ta.value = txt; document.body.appendChild(ta); ta.select(); try { document.execCommand('copy'); done(); } catch (_) {} ta.remove(); }
      });
      st.appendChild(cb);

    f.addEventListener('submit', function (e) {
      e.preventDefault();
      btn.disabled = true;
      say('Отправляем…');
      var ctrl = ('AbortController' in window) ? new AbortController() : null;
      var timer = setTimeout(function () { if (ctrl) ctrl.abort(); }, 25000);
      fetch(ENDPOINT, { method: 'POST', body: new FormData(f), signal: ctrl ? ctrl.signal : undefined, credentials: 'same-origin' })
        .then(function (r) {
          return r.text().then(function (t) {
            var j = null;
            try { j = JSON.parse(t); } catch (_) {}
            return { r: r, j: j };
          });
        })
        .then(function (x) {
          if (x.j && x.j.ok) { say('Спасибо! Сообщение отправлено, мы свяжемся с вами.'); f.reset(); return; }
          var s = x.r.status;
          if (x.j && x.j.error && s >= 400 && s < 500 && s !== 404 && s !== 405) { say(x.j.error); return; }
          fallback();
        })
        .catch(fallback)
        .then(function () { clearTimeout(timer); btn.disabled = false; });
    });
  });
})();
