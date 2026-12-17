// Kurd Technology — page guard.
// Include this on every page that requires a signed-in, non-banned user
// (services.html, cv-builder.html, admin.html). It:
//   1. Redirects to index.html if nobody is signed in.
//   2. Shows a full-screen "you were removed" message if the account is banned.
//   3. Exposes window.kurdtechUser / window.kurdtechProfile for the page to use
//      (e.g. to show an "Owner" badge or an admin-only link).
// Fires a 'kurdtech:ready' event on window once everything is confirmed OK,
// so the page's own script can safely run.

(function () {
  if (!window.SUPABASE_URL || !window.SUPABASE_ANON_KEY) {
    console.warn('Supabase config missing — guard.js cannot verify the session.');
    return;
  }
  const supabase = window.supabase.createClient(window.SUPABASE_URL, window.SUPABASE_ANON_KEY, {
    auth: { persistSession: true, autoRefreshToken: true }
  });
  window.kurdtechSupabase = supabase;

  // full-screen blocking overlay, shown until we know the user is OK
  const overlay = document.createElement('div');
  overlay.id = 'guardOverlay';
  overlay.style.cssText = `
    position:fixed; inset:0; z-index:999; background:#0A0E17;
    display:flex; align-items:center; justify-content:center;
    color:#fff; font-family:'Vazirmatn', sans-serif; font-size:13px;
    flex-direction:column; gap:14px; text-align:center; padding:24px;
  `;
  overlay.innerHTML = `<div id="guardSpinner" style="width:34px;height:34px;border-radius:50%;border:3px solid rgba(255,255,255,.15);border-top-color:#FDBA12;animation:guardSpin .8s linear infinite;"></div>
    <style>@keyframes guardSpin{to{transform:rotate(360deg)}}</style>`;
  document.documentElement.appendChild(overlay);

  function showBanScreen(reason, title) {
    const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    overlay.style.background = '#0A0E17';
    overlay.innerHTML = `
      <style>
        .kg-card,.kg-card *{box-sizing:border-box}
        .kg-card{width:290px;max-width:100%;background:#fff;border-radius:.6rem;overflow:hidden;text-align:center;box-shadow:0 20px 50px rgba(0,0,0,.45);font-family:'Vazirmatn','Noto Kufi Arabic',Tahoma,system-ui,sans-serif}
        .kg-hd{padding:1.1rem .9rem .6rem}
        .kg-ic{display:flex;margin:0 auto;background:#fee2e2;justify-content:center;align-items:center;width:2.75rem;height:2.75rem;border-radius:9999px}
        .kg-ic svg{color:#dc2626;width:1.4rem;height:1.4rem}
        .kg-t{display:block;margin-top:.65rem;color:#111827;font-size:.95rem;font-weight:700;line-height:1.4}
        .kg-m{margin:.4rem 0 0;color:#4b5563;font-size:.85rem;line-height:1.5;font-weight:500}
        .kg-r{margin:.35rem 0 0;color:#6b7280;font-size:.8rem;line-height:1.5}
        .kg-ac{margin:.65rem .9rem .9rem}
        .kg-btn{display:inline-flex;justify-content:center;align-items:center;width:100%;padding:.5rem .9rem;background:#dc2626;color:#fff;font-family:inherit;font-size:.9rem;font-weight:700;border-radius:.375rem;border:none;text-decoration:none;box-shadow:0 1px 2px rgba(0,0,0,.08);transition:background-color .2s ease,transform .12s ease}
        .kg-btn:hover{background:#b91c1c}.kg-btn:active{transform:scale(.98)}
      </style>
      <div class="kg-card" dir="rtl">
        <div class="kg-hd">
          <div class="kg-ic"><svg aria-hidden="true" stroke="currentColor" stroke-width="1.5" viewBox="0 0 24 24" fill="none"><path d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126zM12 15.75h.007v.008H12v-.008z" stroke-linejoin="round" stroke-linecap="round"></path></svg></div>
          <span class="kg-t">ئاگاداری</span>
          <p class="kg-m">${esc(title || 'تۆ لەلایەن سەرۆکی وێبسایتەوە دەرکراویت')}</p>
          ${reason ? `<p class="kg-r">هۆکار: ${esc(reason)}</p>` : ''}
        </div>
        <div class="kg-ac"><a class="kg-btn" href="index.html">باشە</a></div>
      </div>
    `;
  }

  async function run() {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) {
      window.location.href = 'index.html';
      return;
    }

    let { data: profile } = await supabase
      .from('profiles')
      .select('id, full_name, role, banned, ban_reason')
      .eq('id', session.user.id)
      .single();

    if (!profile) {
      // profile row not created yet (trigger delay) — try once more shortly
      await new Promise(r => setTimeout(r, 700));
      const retry = await supabase
        .from('profiles')
        .select('id, full_name, role, banned, ban_reason')
        .eq('id', session.user.id)
        .single();
      profile = retry.data;
    }

    // ---- قوفڵی ئامێر: ئامێری بلۆککراو یان بەستراو بە ئەکاونتێکی تر ----
    if (window.KurdDevice) {
      const st = await window.KurdDevice.check(supabase);
      if (window.KurdDevice.isBad(st) && st !== 'banned') {
        await supabase.auth.signOut();
        showBanScreen(window.KurdDevice.message(st), 'ڕێگەت پێنادرێت بچیتە ژوورەوە');
        return;
      }
    }

    if (profile && profile.banned) {
      await supabase.auth.signOut();
      showBanScreen(profile.ban_reason);
      return;
    }

    window.kurdtechUser = session.user;
    window.kurdtechProfile = profile || { role: 'user', banned: false };
    overlay.remove();
    window.dispatchEvent(new Event('kurdtech:ready'));
  }

  run();
})();
