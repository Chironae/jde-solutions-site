(() => {
  const app = document.querySelector('#app');
  const panel = document.querySelector('#demo-usage');
  const status = panel.querySelector('[role="status"]');
  const toggle = panel.querySelector('#usage-toggle');
  const download = panel.querySelector('#usage-download');
  const clear = panel.querySelector('#usage-clear');
  const key = 'vibe-demo-usage-v1';
  const blank = () => ({version: 1, actions: {}, sequences: {}, gestures: {}});
  let report = blank();
  let enabled = false;
  let previous = '';
  let touch = null;
  try {
    const saved = JSON.parse(localStorage.getItem(key));
    if (saved?.report?.version === 1) {
      const safeCounts = value => Object.fromEntries(Object.entries(value || {}).filter(
        ([name, count]) => /^[\w :/-]{1,120}$/.test(name) && Number.isSafeInteger(count) && count > 0
      ));
      report = {version: 1, actions: safeCounts(saved.report.actions),
        sequences: safeCounts(saved.report.sequences), gestures: safeCounts(saved.report.gestures)};
      enabled = saved.enabled === true;
    }
  } catch {
    // Storage can be disabled on shared or private browsers.
  }
  function save() {
    try {
      localStorage.setItem(key, JSON.stringify({enabled, report}));
      return true;
    } catch {
      return false;
    }
  }
  function refresh(saved = true) {
    const count = Object.values(report.actions).reduce((total, value) => total + value, 0);
    toggle.textContent = enabled ? 'Stop tracking' : 'Start tracking';
    toggle.setAttribute('aria-pressed', String(enabled));
    status.textContent = (enabled ? 'Tracking on' : 'Tracking off') + ' · ' + count +
      ' actions' + (saved ? '' : ' · stored for this page only');
  }
  function increment(bucket, name) {
    if (Object.hasOwn(bucket, name) || Object.keys(bucket).length < 300) {
      Object.defineProperty(bucket, name, {
        value: (Object.hasOwn(bucket, name) ? bucket[name] : 0) + 1,
        writable: true, enumerable: true, configurable: true
      });
    }
  }
  function action(name) {
    if (!enabled) return;
    increment(report.actions, name);
    if (previous) increment(report.sequences, previous + ' / ' + name);
    previous = name;
    refresh(save());
  }
  toggle.addEventListener('click', () => {
    enabled = !enabled;
    previous = '';
    touch = null;
    refresh(save());
  });
  clear.addEventListener('click', () => {
    report = blank();
    previous = '';
    touch = null;
    refresh(save());
  });
  download.addEventListener('click', () => {
    const url = URL.createObjectURL(new Blob([JSON.stringify(report, null, 2)], {type: 'application/json'}));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'vibe-demo-usage.json';
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  });
  document.addEventListener('click', event => {
    const button = event.target.closest('button[data-a]');
    if (button && !button.disabled) {
      const name = button.dataset.a;
      const view = ['tab', 'role'].includes(name) ? button.dataset.v : '';
      const label = view ? name + ':' + view : name;
      if (/^[\w :/-]{1,55}$/.test(label) && enabled) {
        const method = event.detail === 0 ? 'keyboard or assistive' : event.pointerType || 'mouse or touch';
        if (['keyboard or assistive', 'mouse', 'touch', 'pen', 'mouse or touch'].includes(method)) {
          increment(report.gestures, 'activate:' + method);
        }
        action(label);
      }
    }
  }, true);
  app.addEventListener('change', event => {
    if (['member', 'portal', 'duration', 'adminMember', 'tierChange', 'sponsorSelect'].includes(event.target.id)) {
      action('change:' + event.target.id);
    }
  }, true);
  app.addEventListener('submit', event => {
    if (['identifier-checkin', 'room-issue'].includes(event.target.id)) action('submit:' + event.target.id);
  }, true);
  app.addEventListener('touchstart', event => {
    touch = enabled && event.touches.length === 1 && !event.target.closest('input, textarea, select')
      ? event.touches[0] : null;
  }, {passive: true});
  app.addEventListener('touchend', event => {
    if (!enabled || !touch) return;
    const start = touch;
    touch = null;
    const end = Array.from(event.changedTouches).find(point => point.identifier === start.identifier);
    if (!end) return;
    const x = end.clientX - start.clientX;
    const y = end.clientY - start.clientY;
    const distance = Math.max(Math.abs(x), Math.abs(y));
    const gesture = distance < 12 ? 'tap' : distance < 35 ? null :
      Math.abs(x) > Math.abs(y) ? (x > 0 ? 'swipe right' : 'swipe left') :
        (y > 0 ? 'swipe down' : 'swipe up');
    if (gesture) {
      increment(report.gestures, gesture);
      refresh(save());
    }
  }, {passive: true});
  app.addEventListener('touchcancel', () => { touch = null; }, {passive: true});
  refresh();
})();
