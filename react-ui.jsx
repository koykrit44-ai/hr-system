/**
 * React JS UI & After Effects Motion Layer (react-ui.jsx)
 * Enhances the standalone HR & Admin interface with a live executive command strip
 * powered by TypeScript (HREngineTS) and interactive Adobe After Effects Lottie studio.
 */

(function mountReactLayer() {
  if (typeof React === 'undefined' || typeof ReactDOM === 'undefined') return;
  const { useState, useEffect, useMemo, useRef } = React;

  function LottiePreviewBox({ compKey, size = 64, speed = 1, loop = true }) {
    const hostRef = useRef(null);

    useEffect(() => {
      const el = hostRef.current;
      if (!el || typeof lottie === 'undefined') return;
      const pack = window.__AE_MOTION_PACK__ || {};
      const animData = pack[compKey];
      if (!animData) return;

      const reduced =
        window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

      const anim = lottie.loadAnimation({
        container: el,
        renderer: 'svg',
        loop: reduced ? false : loop,
        autoplay: !reduced,
        animationData: JSON.parse(JSON.stringify(animData))
      });
      anim.setSpeed(speed);
      return () => {
        try {
          anim.destroy();
        } catch (e) {}
      };
    }, [compKey, speed, loop]);

    return (
      <div
        ref={hostRef}
        style={{ width: size, height: size }}
        className="inline-flex items-center justify-center shrink-0"
      />
    );
  }

  function AfterEffectsStudioModal({ open, onClose, lang }) {
    const [speed, setSpeed] = useState(1);
    const [darkPreview, setDarkPreview] = useState(false);
    const km = lang === 'km';

    if (!open) return null;

    const compositions = [
      {
        key: 'loginCrest',
        titleKm: 'ត្រាការពារ និងរង្វង់ចលនា (Login Crest)',
        titleEn: 'Corporate Crest Orbit',
        descKm: 'ប្រើសម្រាប់ផ្ទាំង Login និងស្វាគមន៍',
        descEn: 'Dual-orbit corporate mark with trim paths'
      },
      {
        key: 'loadingOrbit',
        titleKm: 'រង្វង់ផ្ទុកទិន្នន័យ (Precision Loader)',
        titleEn: 'Precision Loading Orbit',
        descKm: 'បង្ហាញពេលកំពុងទាញទិន្នន័យពី Firebase',
        descEn: 'Counter-rotating telemetry loader'
      },
      {
        key: 'successSeal',
        titleKm: 'សញ្ញាបញ្ជាក់ជោគជ័យ (Verified Seal)',
        titleEn: 'Verified Approval Seal',
        descKm: 'ប្រើសម្រាប់ការអនុម័តឯកសារ និងបញ្ចប់ប្រតិបត្តិការ',
        descEn: 'Trim-path verification seal for approvals'
      },
      {
        key: 'alertPulse',
        titleKm: 'រលកជូនដំណឹងរហ័ស (Alert Radar)',
        titleEn: 'Notification Alert Pulse',
        descKm: 'ប្រើសម្រាប់ការជូនដំណឹងស្តុកទាប ឬកុងត្រាផុតកំណត់',
        descEn: 'Subtle radar pulse for critical alerts'
      }
    ];

    return (
      <div
        className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4"
        onClick={(e) => {
          if (e.target === e.currentTarget) onClose();
        }}
      >
        <div className="w-full max-w-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                {km ? 'After Effects Motion Studio' : 'After Effects Motion Studio'}
              </h3>
              <p className="text-xs text-slate-500">
                {km
                  ? 'ចលនា JSON (Bodymovin / Lottie v5.9) បង្កើតសម្រាប់ React JS + TypeScript'
                  : 'Bodymovin Lottie v5.9 compositions powered by React + TypeScript'}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-800">
                {[0.5, 1, 1.5].map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setSpeed(s)}
                    className={`px-2.5 py-1 rounded-md text-xs font-semibold tabular-nums transition cursor-pointer ${
                      speed === s
                        ? 'bg-white dark:bg-slate-900 text-blue-600 shadow-xs'
                        : 'text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {s}x
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => setDarkPreview((v) => !v)}
                className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
              >
                {darkPreview ? (km ? 'ផ្ទៃភ្លឺ' : 'Light') : (km ? 'ផ្ទៃងងឹត' : 'Dark')}
              </button>
              <button
                type="button"
                onClick={onClose}
                className="w-8 h-8 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 text-lg cursor-pointer"
              >
                ×
              </button>
            </div>
          </div>

          <div className="p-6 grid grid-cols-1 sm:grid-cols-2 gap-4">
            {compositions.map((comp) => (
              <div
                key={comp.key}
                className={`rounded-xl border p-4 flex items-center gap-4 transition ${
                  darkPreview
                    ? 'bg-slate-950 border-slate-800 text-slate-100'
                    : 'bg-slate-50 border-slate-200 text-slate-900'
                }`}
              >
                <div
                  className={`w-20 h-20 rounded-xl flex items-center justify-center shrink-0 border ${
                    darkPreview ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'
                  }`}
                >
                  <LottiePreviewBox compKey={comp.key} size={64} speed={speed} />
                </div>
                <div className="min-w-0">
                  <div className="text-sm font-bold truncate">
                    {km ? comp.titleKm : comp.titleEn}
                  </div>
                  <div
                    className={`text-xs mt-1 ${
                      darkPreview ? 'text-slate-400' : 'text-slate-600'
                    }`}
                  >
                    {km ? comp.descKm : comp.descEn}
                  </div>
                  <div className="text-[11px] font-mono text-blue-600 mt-1.5">
                    {comp.key} · 60fps
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  function ReactLiveCommandStrip() {
    const [tick, setTick] = useState(0);
    const [studioOpen, setStudioOpen] = useState(false);

    useEffect(() => {
      const onUpdate = () => setTick((t) => t + 1);
      window.addEventListener('hr-db-updated', onUpdate);
      const timer = setInterval(onUpdate, 2500);
      return () => {
        window.removeEventListener('hr-db-updated', onUpdate);
        clearInterval(timer);
      };
    }, []);

    const snapshot = useMemo(() => {
      const db = typeof window.DB !== 'undefined' ? window.DB : null;
      const engine = window.HREngineTS;
      if (engine && typeof engine.computeExecutiveMetrics === 'function') {
        return engine.computeExecutiveMetrics(db);
      }
      return {
        activeEmployees: 0,
        totalAssets: 0,
        totalAssetValueUsd: 0,
        budgetAllocatedUsd: 0,
        budgetSpentUsd: 0,
        budgetUtilizationPct: 0,
        budgetStatus: 'healthy',
        totalDeductionsUsd: 0,
        deductionCases: 0
      };
    }, [tick]);

    const fleetAndBank = useMemo(() => {
      const db = typeof window.DB !== 'undefined' ? window.DB : null;
      const emps = db && Array.isArray(db.employees) ? db.employees : [];
      const activeEmps = emps.filter(
        (e) => e && e.status !== 'resigned' && e.status !== 'terminated'
      );
      const bankLinked = activeEmps.filter(
        (e) =>
          (e.bank_name && String(e.bank_name).trim()) ||
          (e.bank_account && String(e.bank_account).trim())
      ).length;
      const carNamed = activeEmps.filter(
        (e) => e.car_name && String(e.car_name).trim()
      ).length;
      const plateAssigned = activeEmps.filter(
        (e) => e.plate_no && String(e.plate_no).trim()
      ).length;
      const vehicleList = activeEmps.filter(
        (e) =>
          (e.car_name && String(e.car_name).trim()) ||
          (e.plate_no && String(e.plate_no).trim())
      );
      const sampleFleetText = vehicleList
        .slice(0, 2)
        .map((e) => [e.car_name, e.plate_no].filter(Boolean).join(' · '))
        .join(' | ');

      return {
        activeTotal: activeEmps.length,
        bankLinked,
        carNamed,
        plateAssigned,
        vehicleCount: vehicleList.length,
        sampleFleetText
      };
    }, [tick]);

    const lang = typeof window.currentLang !== 'undefined' ? window.currentLang : 'km';
    const km = lang === 'km';
    const isLoggedIn = typeof window.currentUser !== 'undefined' && Boolean(window.currentUser);
    if (!isLoggedIn) return null;

    const formatMoney = (v) =>
      window.HREngineTS && window.HREngineTS.formatUsdTabular
        ? window.HREngineTS.formatUsdTabular(v)
        : '$' + Number(v || 0).toFixed(2);

    const navigateTo = (page) => {
      if (typeof window.showPage === 'function') {
        window.showPage(page);
      }
    };

    const openNewEmp = () => {
      if (typeof window.showPage === 'function') {
        window.showPage('employees');
      }
      if (typeof window.openEmpForm === 'function') {
        window.openEmpForm();
      }
    };

    return (
      <>
        <div className="ae-react-strip mb-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-4 py-3 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <LottiePreviewBox compKey="loginCrest" size={38} />
            <div className="min-w-0">
              <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
                {km ? 'ទិដ្ឋភាពសង្ខេបប្រតិបត្តិការផ្ទាល់' : 'Live Operations Summary'}
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">
                React 18 · TypeScript · After Effects Motion
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-4 text-xs">
            <div>
              <div className="text-[11px] text-slate-500">{km ? 'បុគ្គលិកសកម្ម' : 'Active Staff'}</div>
              <div className="font-bold text-slate-900 dark:text-white tabular-nums font-mono">
                {snapshot.activeEmployees}
              </div>
            </div>
            <div className="h-6 w-px bg-slate-200 dark:bg-slate-800" />
            <button
              type="button"
              onClick={() => navigateTo('employees')}
              className="text-left hover:opacity-80 transition cursor-pointer"
              title={km ? 'ចុចដើម្បីមើលបញ្ជីធនាគារបុគ្គលិក' : 'View employee bank details'}
            >
              <div className="text-[11px] text-slate-500">
                {km ? '🏦 ធនាគារបុគ្គលិក' : '🏦 Bank Linked'}
              </div>
              <div className="font-bold text-emerald-600 dark:text-emerald-400 tabular-nums font-mono">
                {fleetAndBank.bankLinked}/{fleetAndBank.activeTotal}
              </div>
            </button>
            <div className="h-6 w-px bg-slate-200 dark:bg-slate-800" />
            <button
              type="button"
              onClick={() => navigateTo('employees')}
              className="text-left hover:opacity-80 transition cursor-pointer"
              title={
                fleetAndBank.sampleFleetText ||
                (km ? 'ចុចដើម្បីមើលឈ្មោះឡាន និងស្លាកលេខរថយន្ត' : 'View cars & license plates')
              }
            >
              <div className="text-[11px] text-slate-500">
                {km ? '🚗 ឡាន & ស្លាកលេខ' : '🚗 Cars & Plates'}
              </div>
              <div className="font-bold text-sky-600 dark:text-sky-400 tabular-nums font-mono">
                {fleetAndBank.carNamed} {km ? 'ឡាន' : 'cars'} · {fleetAndBank.plateAssigned}{' '}
                {km ? 'ស្លាក' : 'plates'}
              </div>
              {fleetAndBank.sampleFleetText ? (
                <div className="text-[10px] text-slate-500 dark:text-slate-400 truncate max-w-[190px]">
                  {fleetAndBank.sampleFleetText}
                </div>
              ) : null}
            </button>
            <div className="h-6 w-px bg-slate-200 dark:bg-slate-800" />
            <div>
              <div className="text-[11px] text-slate-500">{km ? 'ទ្រព្យសម្ភារៈ' : 'Assets Value'}</div>
              <div className="font-bold text-slate-900 dark:text-white tabular-nums font-mono">
                {snapshot.totalAssets} · {formatMoney(snapshot.totalAssetValueUsd)}
              </div>
            </div>
            <div className="h-6 w-px bg-slate-200 dark:bg-slate-800" />
            <div>
              <div className="text-[11px] text-slate-500">{km ? 'ប្រើប្រាស់ថវិកា' : 'Budget Used'}</div>
              <div
                className={`font-bold tabular-nums font-mono ${
                  snapshot.budgetStatus === 'critical'
                    ? 'text-rose-600'
                    : snapshot.budgetStatus === 'warning'
                    ? 'text-amber-600'
                    : 'text-emerald-600'
                }`}
              >
                {snapshot.budgetUtilizationPct}% ({formatMoney(snapshot.budgetSpentUsd)})
              </div>
            </div>
            <div className="h-6 w-px bg-slate-200 dark:bg-slate-800" />
            <div>
              <div className="text-[11px] text-slate-500">{km ? 'កាត់លុយបាត់/ខូច' : 'Deductions'}</div>
              <div className="font-bold text-slate-900 dark:text-white tabular-nums font-mono">
                {snapshot.deductionCases} · {formatMoney(snapshot.totalDeductionsUsd)}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={openNewEmp}
              className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold transition whitespace-nowrap cursor-pointer"
            >
              {km ? '+ បុគ្គលិកថ្មី' : '+ New Staff'}
            </button>
            <button
              type="button"
              onClick={() => navigateTo('reports')}
              className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold transition whitespace-nowrap cursor-pointer"
            >
              {km ? '📊 របាយការណ៍' : '📊 Reports'}
            </button>
            <button
              type="button"
              onClick={() => setStudioOpen(true)}
              className="px-3 py-1.5 rounded-lg bg-slate-900 dark:bg-blue-600 hover:bg-slate-800 dark:hover:bg-blue-500 text-white text-xs font-semibold transition whitespace-nowrap cursor-pointer"
            >
              {km ? 'មើលចលនា After Effects' : 'After Effects Studio'}
            </button>
          </div>
        </div>

        <AfterEffectsStudioModal
          open={studioOpen}
          onClose={() => setStudioOpen(false)}
          lang={lang}
        />
      </>
    );
  }

  function initMount() {
    const mountEl = document.getElementById('reactLiveMount');
    if (!mountEl) return;
    const root = ReactDOM.createRoot(mountEl);
    root.render(<ReactLiveCommandStrip />);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initMount);
  } else {
    initMount();
  }
})();
