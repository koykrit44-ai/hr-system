 // =====================================================
// FIREBASE CONFIG
// =====================================================
const firebaseConfig = {
  apiKey: "AIzaSyDUipoLKXsa1hIimVCGONpmYuURa4GI0mY",
  authDomain: "hr-system-69403.firebaseapp.com",
  databaseURL: "https://hr-system-69403-default-rtdb.asia-southeast1.firebasedatabase.app",
  projectId: "hr-system-69403",
  storageBucket: "hr-system-69403.firebasestorage.app",
  messagingSenderId: "701323981759",
  appId: "1:701323981759:web:436217b8291bc91809e70a"
};

firebase.initializeApp(firebaseConfig);
const fbDB = firebase.database();
const fbAuth = firebase.auth();
const NCDD_CDN_BASE = 'https://cdn.jsdelivr.net/npm/@sothikhorn/cambodia-gazetteer@2.2.0/data';
const CUSTOM_ADDR_STORAGE_KEY = 'custom_cambodia_locations_v1';
const CUSTOM_ADDR_OPTION = '__custom__';

// ក្រុងទាំង ៣៣ ក្នុងបណ្តាខេត្តនានា (បង្ហាញជា "ក្រុង..." និង "សង្កាត់...")
const KRONG_DISTRICT_CODES = new Set([
  '106', '110', '203', '305', '403', '502', '509', '603', '708', '709',
  '811', '812', '813', '904', '1002', '1105', '1308', '1410', '1505', '1602',
  '1710', '1715', '1801', '1805', '1806', '1904', '2006', '2008', '2108',
  '2204', '2302', '2401', '2506'
]);

const FALLBACK_PROVINCES = [
  { code: '12', name: 'ភ្នំពេញ', en_name: 'Phnom Penh' },
  { code: '21', name: 'តាកែវ', en_name: 'Takeo' },
  { code: '08', name: 'កណ្ដាល', en_name: 'Kandal' },
  { code: '17', name: 'សៀមរាប', en_name: 'Siemreap' },
  { code: '02', name: 'បាត់ដំបង', en_name: 'Battambang' },
  { code: '03', name: 'កំពង់ចាម', en_name: 'Kampong Cham' },
  { code: '18', name: 'ព្រះសីហនុ', en_name: 'Preah Sihanouk' },
  { code: '07', name: 'កំពត', en_name: 'Kampot' },
  { code: '05', name: 'កំពង់ស្ពឺ', en_name: 'Kampong Speu' },
  { code: '14', name: 'ព្រៃវែង', en_name: 'Prey Veng' },
  { code: '20', name: 'ស្វាយរៀង', en_name: 'Svay Rieng' },
  { code: '04', name: 'កំពង់ឆ្នាំង', en_name: 'Kampong Chhnang' },
  { code: '06', name: 'កំពង់ធំ', en_name: 'Kampong Thom' },
  { code: '01', name: 'បន្ទាយមានជ័យ', en_name: 'Banteay Meanchey' },
  { code: '15', name: 'ពោធិ៍សាត់', en_name: 'Pursat' },
  { code: '10', name: 'ក្រចេះ', en_name: 'Kratie' },
  { code: '25', name: 'ត្បូងឃ្មុំ', en_name: 'Tboung Khmum' },
  { code: '09', name: 'កោះកុង', en_name: 'Koh Kong' },
  { code: '23', name: 'កែប', en_name: 'Kep' },
  { code: '24', name: 'ប៉ៃលិន', en_name: 'Pailin' },
  { code: '13', name: 'ព្រះវិហារ', en_name: 'Preah Vihear' },
  { code: '19', name: 'ស្ទឹងត្រែង', en_name: 'Stung Treng' },
  { code: '16', name: 'រតនគិរី', en_name: 'Ratanak Kiri' },
  { code: '11', name: 'មណ្ឌលគិរី', en_name: 'Mondul Kiri' },
  { code: '22', name: 'ឧត្ដរមានជ័យ', en_name: 'Oddar Meanchey' }
];

const _ncddCache = {
  provinces: FALLBACK_PROVINCES,
  districts: [],
  communes: [],
  villagesByProv: {},
  baseLoaded: false,
  basePromise: null
};

function normKmName(s) {
  return String(s || '')
    .trim()
    .replace(/\u200B/g, '')
    .replace(/\u17D2\u178A/g, '\u17D2\u178F')
    .replace(/គិរី/g, 'គីរី')
    .replace(/\s+/g, ' ')
    .toLowerCase();
}

function sameKmName(a, b) {
  return Boolean(a && b && normKmName(a) === normKmName(b));
}

function formatPostal6(code, level) {
  const d = String(code || '').replace(/\D/g, '');
  if (!d) return '';
  if (level === 'province') return d.padStart(2, '0').padEnd(6, '0');
  if (level === 'district') return d.padStart(4, '0').padEnd(6, '0');
  return d.padStart(6, '0').slice(0, 6);
}

function withKmPrefix(name, prefix, alts) {
  const t = String(name || '').trim();
  if (!t) return '';
  if ([prefix].concat(alts || []).some(p => t.startsWith(p))) return t;
  return prefix + t;
}

function getDivType(provObj, distName, distObj) {
  const dn = String(distName || '').trim();
  if (dn.startsWith('ខណ្ឌ')) return 'khan';
  if (dn.startsWith('ក្រុង')) return 'krong';
  if (dn.startsWith('ស្រុក')) return 'srok';
  if (provObj?.code === '12' || sameKmName(provObj?.name, 'ភ្នំពេញ')) return 'khan';
  if (distObj && KRONG_DISTRICT_CODES.has(distObj.code)) return 'krong';
  if (provObj && dn) {
    const clean = dn.replace(/^(ក្រុង|ស្រុក|ខណ្ឌ)\s*/, '');
    const found = _ncddCache.districts.find(
      d => d.code.padStart(4, '0').slice(0, 2) === provObj.code && sameKmName(d.name, clean)
    );
    if (found && KRONG_DISTRICT_CODES.has(found.code)) return 'krong';
  }
  return 'srok';
}

function getDistPrefix(provObj, distName, distObj) {
  const t = getDivType(provObj, distName, distObj);
  if (t === 'khan') return 'ខណ្ឌ';
  if (t === 'krong') return 'ក្រុង';
  return 'ស្រុក';
}

function getComPrefix(provObj, distName, distObj) {
  const t = getDivType(provObj, distName, distObj);
  return (t === 'khan' || t === 'krong') ? 'សង្កាត់' : 'ឃុំ';
}

function getCustomAddrRegistry() {
  try {
    const raw = localStorage.getItem(CUSTOM_ADDR_STORAGE_KEY);
    if (!raw) return { districts: {}, communes: {}, villages: {} };
    const p = JSON.parse(raw);
    return {
      districts: p.districts || {},
      communes: p.communes || {},
      villages: p.villages || {}
    };
  } catch (e) {
    return { districts: {}, communes: {}, villages: {} };
  }
}

function saveCustomAddrRegistry(reg) {
  try {
    localStorage.setItem(CUSTOM_ADDR_STORAGE_KEY, JSON.stringify(reg));
  } catch (e) {}
}

function ensureNcddBaseLoaded() {
  if (_ncddCache.baseLoaded) return Promise.resolve();
  if (!_ncddCache.basePromise) {
    _ncddCache.basePromise = Promise.all([
      fetch(NCDD_CDN_BASE + '/provinces.json').then(r => r.json()),
      fetch(NCDD_CDN_BASE + '/districts.json').then(r => r.json()),
      fetch(NCDD_CDN_BASE + '/communes.json').then(r => r.json())
    ])
      .then(([provs, dists, comms]) => {
        _ncddCache.provinces = [
          ...provs.filter(p => p.code === '12'),
          ...provs.filter(p => p.code !== '12')
        ];
        _ncddCache.districts = dists;
        _ncddCache.communes = comms;
        _ncddCache.baseLoaded = true;
      })
      .catch(() => {
        _ncddCache.basePromise = null;
      });
  }
  return _ncddCache.basePromise;
}

async function fetchVillagesByProvCode(provCode) {
  if (!provCode) return [];
  if (_ncddCache.villagesByProv[provCode]) return _ncddCache.villagesByProv[provCode];
  try {
    const data = await fetch(NCDD_CDN_BASE + '/villages/' + provCode + '.json').then(r => r.json());
    _ncddCache.villagesByProv[provCode] = data;
    return data;
  } catch (e) {
    return [];
  }
}

function ensureCustomInputBox(level, selectEl) {
  if (!selectEl) return null;
  const boxId = 'customAddrBox_' + level;
  let box = document.getElementById(boxId);
  if (box) return box;

  const placeholderMap = {
    district: 'វាយឈ្មោះស្រុក/ក្រុងថ្មី...',
    commune: 'វាយឈ្មោះឃុំ/សង្កាត់ថ្មី...',
    village: 'វាយឈ្មោះភូមិថ្មី...'
  };

  box = document.createElement('div');
  box.id = boxId;
  box.style.cssText = 'display:none; margin-top:6px; gap:4px; align-items:center;';
  box.innerHTML =
    '<input id="customAddrInput_' + level + '" type="text" placeholder="' + placeholderMap[level] + '" style="flex:1; min-width:0; padding:6px 8px; border:1px solid #94a3b8; border-radius:6px; font-size:12px;" />' +
    '<button type="button" onclick="registerCustomAddressItem(\'' + level + '\')" style="padding:6px 9px; background:#2563eb; color:#fff; border:none; border-radius:6px; font-size:12px; cursor:pointer; white-space:nowrap;">ចុះបញ្ជី</button>' +
    '<button type="button" onclick="cancelCustomAddressItem(\'' + level + '\')" style="padding:6px 8px; background:#e2e8f0; color:#1e293b; border:none; border-radius:6px; font-size:12px; cursor:pointer;">វិលវិញ</button>';

  selectEl.parentNode.appendChild(box);
  return box;
}

function toggleCustomAddressBox(level, show) {
  const mapEl = { district: 'addrDistrict', commune: 'addrCommune', village: 'addrVillage' };
  const sel = document.getElementById(mapEl[level]);
  const box = ensureCustomInputBox(level, sel);
  if (!box) return;
  box.style.display = show ? 'flex' : 'none';
  if (show) {
    const inp = document.getElementById('customAddrInput_' + level);
    if (inp) {
      inp.value = '';
      inp.focus();
    }
  }
}

function registerCustomAddressItem(level) {
  const inp = document.getElementById('customAddrInput_' + level);
  const clean = (inp?.value || '').trim();
  if (!clean) return;

  const prov = document.getElementById('addrProvince')?.value || '';
  const dist = document.getElementById('addrDistrict')?.value || '';
  const comm = document.getElementById('addrCommune')?.value || '';
  const reg = getCustomAddrRegistry();

  if (level === 'district' && prov) {
    const key = normKmName(prov);
    reg.districts[key] = reg.districts[key] || [];
    if (!reg.districts[key].some(x => sameKmName(x, clean))) reg.districts[key].push(clean);
    saveCustomAddrRegistry(reg);
    toggleCustomAddressBox('district', false);
    loadDistricts(clean, '', '');
  } else if (level === 'commune' && prov && dist && dist !== CUSTOM_ADDR_OPTION) {
    const key = normKmName(prov) + '::' + normKmName(dist);
    reg.communes[key] = reg.communes[key] || [];
    if (!reg.communes[key].some(x => sameKmName(x, clean))) reg.communes[key].push(clean);
    saveCustomAddrRegistry(reg);
    toggleCustomAddressBox('commune', false);
    loadCommunes(clean, '');
  } else if (level === 'village' && prov && dist && comm && comm !== CUSTOM_ADDR_OPTION) {
    const key = normKmName(prov) + '::' + normKmName(dist) + '::' + normKmName(comm);
    reg.villages[key] = reg.villages[key] || [];
    if (!reg.villages[key].some(x => sameKmName(x, clean))) reg.villages[key].push(clean);
    saveCustomAddrRegistry(reg);
    toggleCustomAddressBox('village', false);
    loadVillages(clean);
  }
}

function cancelCustomAddressItem(level) {
  const mapEl = { district: 'addrDistrict', commune: 'addrCommune', village: 'addrVillage' };
  const sel = document.getElementById(mapEl[level]);
  if (sel) sel.value = '';
  toggleCustomAddressBox(level, false);
  updateFullAddress();
}

function renderProvinceOptions(selectedProv = '') {
  const provEl = document.getElementById('addrProvince');
  if (!provEl) return;
  provEl.innerHTML = '<option value="">-- ជ្រើសរើសខេត្ត (២៥) --</option>';
  _ncddCache.provinces.forEach((p) => {
    const opt = document.createElement('option');
    opt.value = p.name;
    opt.dataset.code = p.code;
    opt.textContent = (p.code === '12' ? 'រាជធានី' : 'ខេត្ត') + p.name + ' (' + p.en_name + ')';
    if (selectedProv && sameKmName(p.name, selectedProv)) opt.selected = true;
    provEl.appendChild(opt);
  });
}

async function populateProvinces(existingEmp = null) {
  const provEl = document.getElementById('addrProvince');
  if (!provEl) return;

  renderProvinceOptions(existingEmp?.province || '');
  await ensureNcddBaseLoaded();

  const currentProv = existingEmp ? (existingEmp.province || '') : (provEl.value || '');
  renderProvinceOptions(currentProv);

  if (existingEmp) {
    await loadDistricts(existingEmp.district || '', existingEmp.commune || '', existingEmp.village || '', true);
    const stEl = document.getElementById('addrStreet');
    const pcEl = document.getElementById('f_postal_code');
    const adEl = document.getElementById('f_addr');
    if (stEl) stEl.value = existingEmp.street_house || '';
    if (pcEl && existingEmp.postal_code) pcEl.value = existingEmp.postal_code;
    if (adEl && existingEmp.current_address) adEl.value = existingEmp.current_address;
  }
}

async function loadDistricts(selectedDist = '', selectedCom = '', selectedVil = '', preserveExisting = false) {
  await ensureNcddBaseLoaded();
  const provEl = document.getElementById('addrProvince');
  const distEl = document.getElementById('addrDistrict');
  const comEl = document.getElementById('addrCommune');
  const vilEl = document.getElementById('addrVillage');
  const postalEl = document.getElementById('f_postal_code');
  if (!provEl || !distEl || !comEl || !vilEl) return;

  toggleCustomAddressBox('district', false);
  toggleCustomAddressBox('commune', false);
  toggleCustomAddressBox('village', false);

  distEl.innerHTML = '<option value="">-- ជ្រើសរើសស្រុក/ក្រុង/ខណ្ឌ --</option>';
  comEl.innerHTML = '<option value="">-- ជ្រើសរើសឃុំ/សង្កាត់ --</option>';
  vilEl.innerHTML = '<option value="">-- ជ្រើសរើសភូមិ --</option>';
  comEl.disabled = true;
  vilEl.disabled = true;

  const provObj = _ncddCache.provinces.find(p => sameKmName(p.name, provEl.value));
  if (!provObj) {
    distEl.disabled = true;
    if (postalEl && !preserveExisting) postalEl.value = '';
    if (!preserveExisting) updateFullAddress();
    return;
  }

  distEl.disabled = false;
  if (postalEl && !preserveExisting) postalEl.value = formatPostal6(provObj.code, 'province');

  const official = _ncddCache.districts.filter(d => d.code.padStart(4, '0').slice(0, 2) === provObj.code);
  official.forEach((d) => {
    const prefix = getDistPrefix(provObj, d.name, d);
    const opt = document.createElement('option');
    opt.value = d.name;
    opt.dataset.code = d.code;
    opt.textContent = withKmPrefix(d.name, prefix, ['ស្រុក', 'ក្រុង', 'ខណ្ឌ']);
    if (selectedDist && sameKmName(d.name, selectedDist)) opt.selected = true;
    distEl.appendChild(opt);
  });

  const reg = getCustomAddrRegistry();
  const customDists = reg.districts[normKmName(provObj.name)] || [];
  customDists.forEach((name) => {
    if (!official.some(d => sameKmName(d.name, name))) {
      const prefix = getDistPrefix(provObj, name, null);
      const opt = document.createElement('option');
      opt.value = name;
      opt.textContent = withKmPrefix(name, prefix, ['ស្រុក', 'ក្រុង', 'ខណ្ឌ']) + ' (ចុះបញ្ជីថ្មី)';
      if (selectedDist && sameKmName(name, selectedDist)) opt.selected = true;
      distEl.appendChild(opt);
    }
  });

  if (selectedDist && !distEl.value) {
    const opt = document.createElement('option');
    opt.value = selectedDist;
    opt.textContent = selectedDist;
    opt.selected = true;
    distEl.appendChild(opt);
  }

  const otherOpt = document.createElement('option');
  otherOpt.value = CUSTOM_ADDR_OPTION;
  otherOpt.textContent = '+ ស្រុក/ក្រុងផ្សេង (ចុះបញ្ជីថ្មី)...';
  distEl.appendChild(otherOpt);

  if (selectedDist) {
    await loadCommunes(selectedCom, selectedVil, preserveExisting);
  } else if (!preserveExisting) {
    updateFullAddress();
  }
}

async function loadCommunes(selectedCom = '', selectedVil = '', preserveExisting = false) {
  await ensureNcddBaseLoaded();
  const provEl = document.getElementById('addrProvince');
  const distEl = document.getElementById('addrDistrict');
  const comEl = document.getElementById('addrCommune');
  const vilEl = document.getElementById('addrVillage');
  const postalEl = document.getElementById('f_postal_code');
  if (!provEl || !distEl || !comEl || !vilEl) return;

  if (distEl.value === CUSTOM_ADDR_OPTION) {
    toggleCustomAddressBox('district', true);
    comEl.innerHTML = '<option value="">-- ជ្រើសរើសឃុំ/សង្កាត់ --</option>';
    vilEl.innerHTML = '<option value="">-- ជ្រើសរើសភូមិ --</option>';
    comEl.disabled = true;
    vilEl.disabled = true;
    return;
  }

  toggleCustomAddressBox('district', false);
  toggleCustomAddressBox('commune', false);
  toggleCustomAddressBox('village', false);

  const provObj = _ncddCache.provinces.find(p => sameKmName(p.name, provEl.value));
  const distVal = distEl.value;
  const distObj = provObj
    ? _ncddCache.districts.find(d => d.code.padStart(4, '0').slice(0, 2) === provObj.code && sameKmName(d.name, distVal))
    : null;
  const comPrefix = getComPrefix(provObj, distVal, distObj);

  comEl.innerHTML = '<option value="">-- ជ្រើសរើស' + comPrefix + ' --</option>';
  vilEl.innerHTML = '<option value="">-- ជ្រើសរើសភូមិ --</option>';
  vilEl.disabled = true;

  if (!provObj || !distVal) {
    comEl.disabled = true;
    if (!preserveExisting) updateFullAddress();
    return;
  }

  comEl.disabled = false;
  if (postalEl && !preserveExisting && distObj) {
    postalEl.value = formatPostal6(distObj.code, 'district');
  }

  const official = distObj ? _ncddCache.communes.filter(c => c.code.slice(0, -2) === distObj.code) : [];
  official.forEach((c) => {
    const opt = document.createElement('option');
    opt.value = c.name;
    opt.dataset.code = c.code;
    opt.textContent = withKmPrefix(c.name, comPrefix, ['ឃុំ', 'សង្កាត់']);
    if (selectedCom && sameKmName(c.name, selectedCom)) opt.selected = true;
    comEl.appendChild(opt);
  });

  const reg = getCustomAddrRegistry();
  const customKey = normKmName(provObj.name) + '::' + normKmName(distVal);
  (reg.communes[customKey] || []).forEach((name) => {
    if (!official.some(c => sameKmName(c.name, name))) {
      const opt = document.createElement('option');
      opt.value = name;
      opt.textContent = withKmPrefix(name, comPrefix, ['ឃុំ', 'សង្កាត់']) + ' (ចុះបញ្ជីថ្មី)';
      if (selectedCom && sameKmName(name, selectedCom)) opt.selected = true;
      comEl.appendChild(opt);
    }
  });

  if (selectedCom && !comEl.value) {
    const opt = document.createElement('option');
    opt.value = selectedCom;
    opt.textContent = selectedCom;
    opt.selected = true;
    comEl.appendChild(opt);
  }

  const otherOpt = document.createElement('option');
  otherOpt.value = CUSTOM_ADDR_OPTION;
  otherOpt.textContent = '+ ' + comPrefix + 'ផ្សេង (ចុះបញ្ជីថ្មី)...';
  comEl.appendChild(otherOpt);

  if (selectedCom) {
    await loadVillages(selectedVil, preserveExisting);
  } else if (!preserveExisting) {
    updateFullAddress();
  }
}

async function loadVillages(selectedVil = '', preserveExisting = false) {
  await ensureNcddBaseLoaded();
  const provEl = document.getElementById('addrProvince');
  const distEl = document.getElementById('addrDistrict');
  const comEl = document.getElementById('addrCommune');
  const vilEl = document.getElementById('addrVillage');
  const postalEl = document.getElementById('f_postal_code');
  if (!provEl || !distEl || !comEl || !vilEl) return;

  if (comEl.value === CUSTOM_ADDR_OPTION) {
    toggleCustomAddressBox('commune', true);
    vilEl.innerHTML = '<option value="">-- ជ្រើសរើសភូមិ --</option>';
    vilEl.disabled = true;
    return;
  }

  toggleCustomAddressBox('commune', false);
  toggleCustomAddressBox('village', false);

  const provObj = _ncddCache.provinces.find(p => sameKmName(p.name, provEl.value));
  const distVal = distEl.value;
  const comVal = comEl.value;

  if (!provObj || !distVal || !comVal) {
    vilEl.innerHTML = '<option value="">-- ជ្រើសរើសភូមិ --</option>';
    vilEl.disabled = true;
    if (!preserveExisting) updateFullAddress();
    return;
  }

  const distObj = _ncddCache.districts.find(
    d => d.code.padStart(4, '0').slice(0, 2) === provObj.code && sameKmName(d.name, distVal)
  );
  const comObj = distObj
    ? _ncddCache.communes.find(c => c.code.slice(0, -2) === distObj.code && sameKmName(c.name, comVal))
    : null;

  if (postalEl && !preserveExisting && comObj) {
    postalEl.value = formatPostal6(comObj.code, 'commune');
  }

  vilEl.disabled = true;
  vilEl.innerHTML = '<option value="">កំពុងផ្ទុកបញ្ជីភូមិ...</option>';

  let official = [];
  if (comObj) {
    const provVillages = await fetchVillagesByProvCode(provObj.code);
    official = provVillages.filter(v => v.code.slice(0, -2) === comObj.code);
  }

  vilEl.innerHTML = '<option value="">-- ជ្រើសរើសភូមិ --</option>';
  vilEl.disabled = false;

  official.forEach((v) => {
    const opt = document.createElement('option');
    opt.value = v.name;
    opt.textContent = v.name;
    if (selectedVil && sameKmName(v.name, selectedVil)) opt.selected = true;
    vilEl.appendChild(opt);
  });

  const reg = getCustomAddrRegistry();
  const customKey = normKmName(provObj.name) + '::' + normKmName(distVal) + '::' + normKmName(comVal);
  (reg.villages[customKey] || []).forEach((name) => {
    if (!official.some(v => sameKmName(v.name, name))) {
      const opt = document.createElement('option');
      opt.value = name;
      opt.textContent = name + ' (ចុះបញ្ជីថ្មី)';
      if (selectedVil && sameKmName(name, selectedVil)) opt.selected = true;
      vilEl.appendChild(opt);
    }
  });

  if (selectedVil && !vilEl.value) {
    const opt = document.createElement('option');
    opt.value = selectedVil;
    opt.textContent = selectedVil;
    opt.selected = true;
    vilEl.appendChild(opt);
  }

  const otherOpt = document.createElement('option');
  otherOpt.value = CUSTOM_ADDR_OPTION;
  otherOpt.textContent = '+ ភូមិផ្សេង (ចុះបញ្ជីថ្មី)...';
  vilEl.appendChild(otherOpt);

  if (!preserveExisting) updateFullAddress();
}

function updateFullAddress() {
  const prov = document.getElementById('addrProvince')?.value || '';
  const dist = document.getElementById('addrDistrict')?.value || '';
  const comm = document.getElementById('addrCommune')?.value || '';
  const vilEl = document.getElementById('addrVillage');
  const vil = vilEl?.value || '';

  if (vil === CUSTOM_ADDR_OPTION) {
    toggleCustomAddressBox('village', true);
    return;
  }
  toggleCustomAddressBox('village', false);

  const provObj = _ncddCache.provinces.find(p => sameKmName(p.name, prov));
  const distObj = provObj
    ? _ncddCache.districts.find(d => d.code.padStart(4, '0').slice(0, 2) === provObj.code && sameKmName(d.name, dist))
    : null;

  const isCap = Boolean(provObj?.code === '12' || sameKmName(prov, 'ភ្នំពេញ'));
  const distPrefix = getDistPrefix(provObj, dist, distObj);
  const comPrefix = getComPrefix(provObj, dist, distObj);

  const street = (document.getElementById('addrStreet')?.value || '').trim();
  const parts = [];
  if (street) parts.push(street);
  if (vil && vil !== CUSTOM_ADDR_OPTION) parts.push(withKmPrefix(vil, 'ភូមិ', ['ភូមិ']));
  if (comm && comm !== CUSTOM_ADDR_OPTION) parts.push(withKmPrefix(comm, comPrefix, ['ឃុំ', 'សង្កាត់']));
  if (dist && dist !== CUSTOM_ADDR_OPTION) parts.push(withKmPrefix(dist, distPrefix, ['ស្រុក', 'ក្រុង', 'ខណ្ឌ']));
  if (prov) parts.push(withKmPrefix(prov, isCap ? 'រាជធានី' : 'ខេត្ត', ['ខេត្ត', 'រាជធានី']));

  const addrEl = document.getElementById('f_addr');
  if (addrEl) addrEl.value = parts.join(' ');
}

function resetAddressPicker() {
  const provEl = document.getElementById('addrProvince');
  const stEl = document.getElementById('addrStreet');
  if (provEl) provEl.value = '';
  if (stEl) stEl.value = '';
  loadDistricts();
}
// =====================================================
// 2FA (EmailJS) & CLOUDINARY CONFIG (Configurable via Settings)
// =====================================================
const EMAILJS_PUBLIC_KEY  = '3Xx8-wRGrOzYnxSpe';
const EMAILJS_SERVICE_ID  = 'service_6trd909';
const EMAILJS_TEMPLATE_ID = 'template_o43qn23';
const DEFAULT_2FA_EMAIL   = 'sokritmao@gmail.com';

function getEmailJSConfig() {
  const s = (typeof DB !== 'undefined' && DB.settings) ? DB.settings : {};
  return {
    enabled: s.twoFactorEnabled !== false,
    toEmail: (s.twoFactorEmail || DEFAULT_2FA_EMAIL).trim(),
    publicKey: (s.emailjsPublicKey || EMAILJS_PUBLIC_KEY).trim(),
    serviceId: (s.emailjsServiceId || EMAILJS_SERVICE_ID).trim(),
    templateId: (s.emailjsTemplateId || EMAILJS_TEMPLATE_ID).trim()
  };
}

if (typeof emailjs !== 'undefined') {
  try { emailjs.init(EMAILJS_PUBLIC_KEY); } catch(e) {}
}

// =====================================================
// CLOUDINARY CONFIG
// =====================================================
const CLOUDINARY_CLOUD_NAME = 'yx3vllbn';
const CLOUDINARY_UPLOAD_PRESET = 'hr_system_upload';

function getCloudinaryConfig() {
  const s = (typeof DB !== 'undefined' && DB.settings) ? DB.settings : {};
  return {
    cloudName: (s.cloudinaryCloudName || CLOUDINARY_CLOUD_NAME).trim(),
    uploadPreset: (s.cloudinaryUploadPreset || CLOUDINARY_UPLOAD_PRESET).trim()
  };
}

// ✅ Upload File ទៅ Cloudinary
async function uploadToCloudinary(file) {
  const cfg = getCloudinaryConfig();
  const formData = new FormData();
  formData.append('file', file);
  formData.append('upload_preset', cfg.uploadPreset);
  
  // ✅ ប្រើ raw/upload សម្រាប់ PDF និង Word
  const isPDF = file.type === 'application/pdf';
  const isWord = file.type.includes('word') || file.name.endsWith('.doc') || file.name.endsWith('.docx');
  const uploadType = (isPDF || isWord) ? 'raw' : 'auto';
  
  const url = `https://api.cloudinary.com/v1_1/${cfg.cloudName}/${uploadType}/upload`;
  
  console.log('Uploading to:', url);
  
  const response = await fetch(url, {
    method: 'POST',
    body: formData
  });
  
  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    console.error('Upload failed:', errorData);
    throw new Error(errorData.error?.message || 'Upload failed');
  }
  
  return await response.json();
}
// =====================================================
// CONSTANTS
// =====================================================
const SESSION_TIMEOUT = 30 * 60 * 1000;
const SESSION_WARNING = 60 * 1000;
const ACTIVITY_KEY = 'hr_v5_activity';
const STORAGE_KEY = 'hr_complete_v5';
const SESSION_KEY = 'hr_session_v5';
let sessionTimer = null;
let warningTimer = null;
let countdownInterval = null;
// =====================================================
// I18N - INTERNATIONALIZATION (Khmer <-> English)
// =====================================================
const TRANSLATIONS = {
  km: {
    // ===== APP / LOGIN / SESSION =====
    appTitle: 'ប្រព័ន្ធគ្រប់គ្រងធនធានមនុស្ស និងរដ្ឋបាល',
    loadingText: 'កំពុងដំណើរការ...',
    sessionWarningText: 'វគ្គប្រើប្រាស់នឹងផុតកំណត់ក្នុង',
    seconds: 'វិនាទី',
    extendBtn: 'បន្ត',
    loginSubtitle: 'ប្រព័ន្ធគ្រប់គ្រងធនធានមនុស្ស និងភស្តុភារសហគ្រាស',
    loginUserLabel: 'ឈ្មោះអ្នកប្រើ ឬ អ៊ីមែល',
    loginUserPlaceholder: 'បញ្ចូលឈ្មោះអ្នកប្រើ...',
    loginPassLabel: 'លេខសម្ងាត់',
    loginPassPlaceholder: 'បញ្ចូលលេខសម្ងាត់...',
    loginBtn: 'ចូលប្រើប្រាស់',
    loginFooter: 'ការចូលប្រើប្រាស់មានសុវត្ថិភាព · រក្សាទុកស្វ័យប្រវត្តិ',
    loginInvalid: 'ឈ្មោះអ្នកប្រើ ឬលេខសម្ងាត់មិនត្រឹមត្រូវ',
    brandSubtitle: 'ប្រព័ន្ធគ្រប់គ្រងរដ្ឋបាល',
    darkModeTitle: 'ប្តូរពន្លឺ / ងងឹត',
    notificationsTitle: 'ការជូនដំណឹង',
    notifEmpty: 'មិនមានការជូនដំណឹងថ្មីទេ',
    notifPendingLeave: 'សុំច្បាប់រង់ចាំអនុម័ត',
    notifLowStock: 'ទំនិញជិតអស់ស្តុក',
    notifExpiringContracts: 'កិច្ចសន្យាជិតផុតកំណត់',
    notifViewAll: 'ចុចដើម្បីពិនិត្យ',
    roleSuperAdmin: 'អ្នកគ្រប់គ្រងកំពូល (Super Admin)',
    roleHrManager: 'ប្រធានផ្នែក HR (HR Manager)',
    roleAccountant: 'គណនេយ្យករ (Accountant)',
    roleLeader: 'ប្រធានក្រុម (Leader)',
    roleStaff: 'បុគ្គលិក (Staff)',

    // ===== SIDEBAR =====
    dashboard: 'ផ្ទាំងគ្រប់គ្រង',
    employees: 'បញ្ជីបុគ្គលិក',
    orgchart: 'រចនាសម្ព័ន្ធស្ថាប័ន',
    organization: 'រចនាសម្ព័ន្ធក្រុមហ៊ុន',
    positions: 'មុខតំណែង និងកម្រិត',
    attendance: 'វត្តមាន',
    leave: 'សុំច្បាប់',
    payroll: 'ប្រាក់ខែ',
    budgets: 'គ្រប់គ្រងថវិកា',
    notifications: 'ការជូនដំណឹង',
    documents: 'ឯកសារ',
    assets: 'សម្ភារៈក្រុមហ៊ុន',
    assetDashboard: 'ស្ថិតិសម្ភារៈ',
    assetHistory: 'ប្រវត្តិសម្ភារៈ',
    assetIssues: 'ប្រគល់ / ផ្ទេរ',
    contracts: 'កិច្ចសន្យា',
    vehicles: 'ការថែទាំរថយន្ត',
    inventory: 'ស្តុកទំនិញ',
    suppliers: 'អ្នកផ្គត់ផ្គង់',
    purchase: 'ការបញ្ជាទិញ',
    reports: 'របាយការណ៍',
    audit: 'កំណត់ត្រាសកម្មភាព',
    settings: 'ការកំណត់',

    // ===== SECTIONS =====
    sectionMain: 'ទូទៅ',
    sectionHR: 'ធនធានមនុស្ស',
    sectionOps: 'ប្រតិបត្តិការ',
    sectionAdmin: 'រដ្ឋបាល',
    sectionLogistics: 'ភស្តុភារ និងស្តុក',
    sectionSystem: 'ប្រព័ន្ធ',

    // ===== PAGE TITLES =====
    pageDashboard: '📊 ផ្ទាំងគ្រប់គ្រង',
    pageDashboardSub: 'ទិដ្ឋភាពទូទៅ និងស្ថិតិសង្ខេប',
    pageEmployees: '👥 បញ្ជីបុគ្គលិក',
    pageEmployeesSub: 'គ្រប់គ្រងទិន្នន័យបុគ្គលិកទាំងអស់',
    pageOrgchart: '🌳 រចនាសម្ព័ន្ធស្ថាប័ន',
    pageOrgchartSub: 'ប្លង់បែងចែកឋានានុក្រមក្រុមហ៊ុន',
    pageOrganization: '🏢 រចនាសម្ព័ន្ធក្រុមហ៊ុន',
    pageOrganizationSub: 'ក្រុមហ៊ុន សាខា ផ្នែក និងក្រុមការងារ',
    pagePositions: '💼 មុខតំណែង និងកម្រិតការងារ',
    pagePositionsSub: 'គ្រប់គ្រងមុខតំណែង និងប្រភេទប្រាក់ខែ',
    pageAttendance: '⏰ វត្តមានបុគ្គលិក',
    pageAttendanceSub: 'តាមដានការចូល-ចេញ យឺត និងថែមម៉ោង',
    pageLeave: '🏖️ សំណើសុំច្បាប់',
    pageLeaveSub: 'គ្រប់គ្រង និងអនុម័តច្បាប់ឈប់សម្រាក',
    pagePayroll: '💰 គណនាប្រាក់ខែ',
    pagePayrollSub: 'គណនាប្រាក់ខែគោល ការកាត់ និងប្រាក់សុទ្ធ',
    pageBudgets: '💳 គ្រប់គ្រងថវិកា និងចំណាយ',
    pageBudgetsSub: 'ផែនការថវិកា ការចំណាយជាក់ស្ដែង និងការប្រៀបធៀបស្វ័យប្រវត្តិ',
    pageNotifications: '🔔 មជ្ឈមណ្ឌលជូនដំណឹងស្វ័យប្រវត្តិ',
    pageNotificationsSub: 'តាមដានការព្រមានហិរញ្ញវត្ថុ ស្តុក កិច្ចសន្យា និងការធានាទ្រព្យសម្បត្តិ',
    quickSearchBtn: 'ស្វែងរកសម្ភារៈ',
    pageDocuments: '📁 គ្រប់គ្រងឯកសារ',
    pageDocumentsSub: 'រក្សាទុក និងចាត់ថ្នាក់ឯកសារបុគ្គលិក',
    pageAssets: '💼 សម្ភារៈក្រុមហ៊ុន',
    pageAssetsSub: 'គ្រប់គ្រងទ្រព្យសម្បត្តិ និងឧបករណ៍',
    pageAssetDashboard: '📊 ផ្ទាំងស្ថិតិសម្ភារៈ',
    pageAssetDashboardSub: 'ទិដ្ឋភាពទូទៅ តម្លៃ និងស្ថានភាពសម្ភារៈ',
    pageAssetHistory: '📜 ប្រវត្តិសម្ភារៈ',
    pageAssetHistorySub: 'កំណត់ត្រាសកម្មភាព និងប្រវត្តិផ្ទេរសម្ភារៈ',
    pageAssetIssues: '📤 ប្រគល់ / ផ្ទេរ / ត្រឡប់សម្ភារៈ',
    pageAssetIssuesSub: 'គ្រប់គ្រងការប្រគល់ ផ្ទេរ ជួសជុល និងរាប់ស្តុក',
    pageContracts: '📝 គ្រប់គ្រងកិច្ចសន្យា',
    pageContractsSub: 'កិច្ចសន្យាការងារ និងកិច្ចព្រមព្រៀងផ្សេងៗ',
    pageVehicles: '🔧 ការថែទាំ និងតាមដានរថយន្ត',
    pageVehiclesSub: 'គ្រប់គ្រងបញ្ហា សេវាជួសជុល និងស្ថានភាពរថយន្ត',
    pageInventory: '📦 គ្រប់គ្រងស្តុកទំនិញ',
    pageInventorySub: 'តាមដានបរិមាណស្តុក និងចលនាចេញ-ចូល',
    pageSuppliers: '🏭 អ្នកផ្គត់ផ្គង់',
    pageSuppliersSub: 'បញ្ជីក្រុមហ៊ុន និងដៃគូផ្គត់ផ្គង់',
    pagePurchase: '🛒 ការបញ្ជាទិញ (PO)',
    pagePurchaseSub: 'គ្រប់គ្រងវិក្កយបត្រ និងការបញ្ជាទិញ',
    pageReports: '📈 របាយការណ៍សរុប',
    pageReportsSub: 'ទាញយករបាយការណ៍ Excel និង PDF គ្រប់ផ្នែក',
    pageAudit: '🔒 កំណត់ត្រាសកម្មភាព',
    pageAuditSub: 'តាមដានប្រវត្តិការផ្លាស់ប្តូរក្នុងប្រព័ន្ធ',
    pageSettings: '⚙️ ការកំណត់ប្រព័ន្ធ',
    pageSettingsSub: 'គ្រប់គ្រងក្រុមហ៊ុន អ្នកប្រើ និងការបម្រុងទុក',

    // ===== COMMON =====
    today: 'ថ្ងៃនេះ',
    logout: 'ចាកចេញ',
    save: 'រក្សាទុក',
    cancel: 'បោះបង់',
    close: 'បិទ',
    delete: 'លុប',
    edit: 'កែ',
    add: 'បន្ថែម',
    create: 'បង្កើត',
    update: 'កែប្រែ',
    search: 'ស្វែងរក',
    status: 'ស្ថានភាព',
    actions: 'សកម្មភាព',
    salary: 'ប្រាក់ខែ',
    employee: 'បុគ្គលិក',
    department: 'ផ្នែក',
    position: 'មុខតំណែង',
    date: 'កាលបរិច្ឆេទ',
    notes: 'ចំណាំ',
    remarks: 'កំណត់សម្គាល់',
    confirm: 'បញ្ជាក់',
    approve: 'អនុម័ត',
    reject: 'បដិសេធ',
    export: 'ទាញយក',
    import: 'នាំចូល',
    print: 'បោះពុម្ព',
    download: 'ទាញយក',
    upload: 'ផ្ទុកឡើង',
    preview: 'មើលជាមុន',
    filter: 'តម្រង',
    all: 'ទាំងអស់',
    active: 'សកម្ម',
    total: 'សរុប',
    employees_plural: 'បុគ្គលិក',
    yes: 'បាទ / ចាស',
    no: 'ទេ',
    none: 'គ្មាន',
    back: 'ថយក្រោយ',
    next: 'បន្ទាប់',
    prev: 'មុន',
    resetFilter: 'សម្អាតតម្រង',
    selectPrompt: '-- សូមជ្រើសរើស --',
    code: 'កូដ',
    name: 'ឈ្មោះ',
    phone: 'លេខទូរស័ព្ទ',
    email: 'អ៊ីមែល',
    address: 'អាសយដ្ឋាន',
    category: 'ប្រភេទ',
    unit: 'ឯកតា',
    location: 'ទីតាំង',
    price: 'តម្លៃ',
    totalValue: 'តម្លៃសរុប',
    createdAt: 'កាលបរិច្ឆេទបង្កើត',
    excelBtn: '📊 Excel',
    pdfBtn: '📕 PDF',
    savedMsg: 'រក្សាទុកបានជោគជ័យ',
    addedMsg: 'បានបន្ថែមដោយជោគជ័យ',
    updatedMsg: 'បានកែប្រែដោយជោគជ័យ',
    deletedMsg: 'បានលុបដោយជោគជ័យ',
    fillRequired: 'សូមបំពេញព័ត៌មានចាំបាច់',
    noPermission: 'អ្នកមិនមានសិទ្ធិអនុវត្តមុខងារនេះទេ',
    justNow: 'មុននេះបន្តិច',
    minAgo: 'នាទីមុន',
    hourAgo: 'ម៉ោងមុន',
    dayAgo: 'ថ្ងៃមុន',
    yearsUnit: 'ឆ្នាំ',
    monthsUnit: 'ខែ',
    lessThanMonth: 'តិចជាង ១ ខែ',
    view: 'មើល',
    saveChanges: 'រក្សាទុកការផ្លាស់ប្តូរ',
    deleteConfirm: 'តើអ្នកប្រាកដជាចង់លុបទិន្នន័យនេះមែនទេ?',

    // ===== DASHBOARD =====
    dashTotalEmp: 'បុគ្គលិកសរុប',
    dashActiveEmp: 'សកម្ម',
    dashDept: 'ផ្នែក',
    dashBranch: 'សាខា',
    dashTotalSalary: 'ប្រាក់ខែសរុប',
    dashPending: 'រង់ចាំ',
    dashMonthly: 'ប្រចាំខែ',
    dashLowStock: 'ស្តុកតិច',
    dashNeedOrder: 'ត្រូវបញ្ជាទិញ',
    dashEnough: 'គ្រប់គ្រាន់',
    dashPendingLeave: 'ច្បាប់រង់ចាំ',
    dashPendingPO: 'PO រង់ចាំ',
    dashActiveContract: 'កិច្ចសន្យាសកម្ម',
    dashClick: 'ចុចមើល',
    dashEmpByDept: '📊 បុគ្គលិកតាមផ្នែក',
    dashAttendance7d: '📈 វត្តមានប្រចាំថ្ងៃ (៧ ថ្ងៃ)',
    dashPendingLeaves: '📋 សំណើសុំច្បាប់រង់ចាំ',
    dashViewAll: 'មើលទាំងអស់',
    dashRecentActivity: '🕒 សកម្មភាពថ្មីៗ',
    dashNoPendingLeave: 'មិនមានសំណើរង់ចាំទេ',
    dashNoActivity: 'មិនទាន់មានសកម្មភាពទេ',
    dashTotalAssets: 'សម្ភារៈសរុប',
    dashVehicles: 'យានយន្តកំពុងតាមដាន',

    // ===== EMPLOYEE MASTER =====
    empSearch: '🔍 ស្វែងរកឈ្មោះ ឬ អត្តលេខ...',
    empAllStatus: 'គ្រប់ស្ថានភាព',
    empAllTypes: 'គ្រប់ប្រភេទការងារ',
    empProbation: 'សាកល្បង',
    empOnLeave: 'ឈប់សម្រាក',
    empPerPage: 'នាក់',
    empAdd: '+ បន្ថែមបុគ្គលិក',
    empBulkTransfer: '🔄 ផ្ទេរជាក្រុម',
    empImportExcel: '📥 នាំចូល Excel',
    empPhoto: 'រូបថត',
    empID: 'អត្តលេខ',
    empCode: 'កូដ',
    empName: 'ឈ្មោះ',
    empDept: 'ផ្នែក',
    empPosition: 'មុខតំណែង',
    empGender: 'ភេទ',
    empHireDate: 'ថ្ងៃចូលធ្វើការ',
    empServiceYears: 'អាយុកាលការងារ',
    empStatus: 'ស្ថានភាព',
    empActions: 'សកម្មភាព',
    empNoData: 'មិនមានទិន្នន័យ',
    empShowing: 'បង្ហាញ',
    empOf: 'ក្នុងចំណោម',
    empTabBasic: 'ព័ត៌មានផ្ទាល់ខ្លួន',
    empTabContact: 'ទំនាក់ទំនង',
    empTabWork: 'ការងារ',
    empTabSalary: 'ប្រាក់ខែ និងធានារ៉ាប់រង',
    empTabBank: 'ធនាគារ',
    empTabDriver: 'បើកបរ និងដឹកជញ្ជូន',
    empTabEmergency: 'ទំនាក់ទំនងបន្ទាន់',
    empTabFamily: 'គ្រួសារ និងប្រវត្តិ',
    empTabDocs: 'ឯកសារ',
    empNewTitle: '➕ បន្ថែមបុគ្គលិកថ្មី',
    empEditTitle: '✏️ កែប្រែព័ត៌មានបុគ្គលិក',
    empProfileTitle: '👤 ប្រវត្តិរូបបុគ្គលិក',
    empPrintProfile: '🖨️ បោះពុម្ពប្រវត្តិរូប',
    empPrintContract: '📜 កិច្ចសន្យា ១ឆ្នាំ (PDF)',
    empFirstName: 'នាមខ្លួន',
    empLastName: 'នាមត្រកូល',
    empFullName: 'ឈ្មោះពេញ',
    empDOB: 'ថ្ងៃខែឆ្នាំកំណើត',
    empNationalId: 'លេខអត្តសញ្ញាណប័ណ្ណ',
    empIdStatus: 'ស្ថានភាពអត្តសញ្ញាណប័ណ្ណ',
    empIdExpiry: 'ថ្ងៃផុតកំណត់អត្តសញ្ញាណប័ណ្ណ',
    empMaritalStatus: 'ស្ថានភាពគ្រួសារ',
    empEmploymentType: 'ប្រភេទការងារ',
    empBranch: 'សាខា',
    empDivision: 'ផ្នែករង',
    empTeam: 'ក្រុម',
    empGrade: 'កម្រិតការងារ',
    empManager: 'អ្នកគ្រប់គ្រងផ្ទាល់',
    empRouteType: 'ប្រភេទផ្លូវដឹកជញ្ជូន',
    empTruckType: 'ប្រភេទរថយន្ត',
    empLicenseNo: 'លេខប័ណ្ណបើកបរ',
    empLicenseStatus: 'ស្ថានភាពប័ណ្ណបើកបរ',
    empLicenseExpiry: 'ថ្ងៃផុតកំណត់ប័ណ្ណ',
    empPlateNo: 'ស្លាកលេខរថយន្ត',
    empBankName: 'ឈ្មោះធនាគារ',
    empBankAccount: 'លេខគណនីធនាគារ',
    empEmergencyName: 'ឈ្មោះអ្នកទំនាក់ទំនងបន្ទាន់',
    empEmergencyRel: 'ទំនាក់ទំនងជាមួយបុគ្គលិក',
    empEmergencyPhone: 'លេខទូរស័ព្ទបន្ទាន់',
    empEducation: 'កម្រិតវប្បធម៌ / ការអប់រំ',
    empSkills: 'ជំនាញ',
    empHistory: 'ប្រវត្តិការងារមុន',
    empSons: 'ចំនួនកូនប្រុស',
    empDaughters: 'ចំនួនកូនស្រី',

    // ===== ORGANIZATION & POSITIONS =====
    orgCompanies: 'ក្រុមហ៊ុន',
    orgBranches: 'សាខា',
    orgDepartments: 'ផ្នែក',
    orgDivisions: 'ផ្នែករង',
    orgTeams: 'ក្រុម',
    orgPositions: 'មុខតំណែង',
    posTitle: 'ចំណងជើងមុខតំណែង',
    posCount: 'ចំនួនបុគ្គលិក',
    jobGrades: 'កម្រិតការងារ',
    posLevel: 'កម្រិត',
    gradeMinSalary: 'ប្រាក់ខែអប្បបរមា',
    gradeMaxSalary: 'ប្រាក់ខែអតិបរមា',

    // ===== ATTENDANCE =====
    attCheckInAll: '✅ Check In ទាំងអស់',
    attCheckOutAll: '🔴 Check Out ទាំងអស់',
    attCheckIn: 'ម៉ោងចូល',
    attCheckOut: 'ម៉ោងចេញ',
    attLate: 'យឺត (នាទី)',
    attOT: 'ថែមម៉ោង (នាទី)',
    attEmployee: 'បុគ្គលិក',
    attDepartment: 'ផ្នែក',

    // ===== LEAVE =====
    leaveManageTypes: '⚙️ គ្រប់គ្រងប្រភេទច្បាប់',
    leaveRequest: '+ ស្នើសុំច្បាប់',
    leaveType: 'ប្រភេទច្បាប់',
    leaveStart: 'ថ្ងៃចាប់ផ្តើម',
    leaveEnd: 'ថ្ងៃបញ្ចប់',
    leaveDays: 'ចំនួនថ្ងៃ',
    leaveStatus: 'ស្ថានភាព',
    leaveReason: 'មូលហេតុ',
    leavePaid: 'មានប្រាក់ខែ',
    leaveUnpaid: 'គ្មានប្រាក់ខែ',
    leaveMaxDays: 'ចំនួនថ្ងៃអតិបរមា',

    // ===== PAYROLL =====
    payMonth: 'ខែ',
    payYear: 'ឆ្នាំ',
    payCalculate: '⚡ គណនាប្រាក់ខែ',
    payID: 'អត្តលេខ',
    payName: 'ឈ្មោះ',
    payGender: 'ភេទ',
    payHireDate: 'ថ្ងៃចូល',
    payPosition: 'មុខតំណែង',
    payBase: 'ប្រាក់ខែគោល',
    payDeduction: 'ការកាត់ប្រាក់',
    payGross: 'ប្រាក់ខែសរុប',
    payTotalDeduct: 'កាត់ប្រាក់សរុប',
    payNet: 'ប្រាក់ខែសុទ្ធ',
    payFingerprint: 'ស្នាមមេដៃ',
    payMale: 'ប្រុស',
    payFemale: 'ស្រី',
    payClickCalculate: 'ចុច "គណនាប្រាក់ខែ" ដើម្បីបង្កើតតារាងប្រាក់ខែ',

    // ===== DOCUMENTS =====
    docTitle: 'គ្រប់គ្រងឯកសារបុគ្គលិក',
    docSelectEmp: 'ជ្រើសរើសបុគ្គលិក',
    docCategory: 'ប្រភេទឯកសារ',
    docFile: 'ឯកសារ',
    docUploadBtn: '📤 ផ្ទុកឯកសារឡើង',
    docAllCategories: 'គ្រប់ប្រភេទឯកសារ',
    docNoDocs: 'មិនទាន់មានឯកសារនៅឡើយទេ',

    // ===== ASSETS =====
    assetAdd: '+ បន្ថែមសម្ភារៈ',
    assetCode: 'លេខកូដសម្ភារៈ',
    assetName: 'ឈ្មោះសម្ភារៈ',
    assetCategory: 'ប្រភេទ',
    assetBrandModel: 'ម៉ាក / ម៉ូដែល',
    assetSerial: 'លេខសៀរៀល (S/N)',
    assetCondition: 'លក្ខខណ្ឌ',
    assetHolder: 'អ្នកកាន់កាប់',
    assetIssue: '📤 ប្រគល់សម្ភារៈ',
    assetReturn: '📥 ប្រគល់ត្រឡប់',
    assetTransfer: '🔄 ផ្ទេរសម្ភារៈ',
    assetWarranty: 'ផុតកំណត់ធានា',
    assetPurchaseDate: 'ថ្ងៃទិញ',
    assetPurchasePrice: 'តម្លៃទិញ',

    // ===== CONTRACTS =====
    conAdd: '+ បង្កើតកិច្ចសន្យា',
    conType: 'ប្រភេទកិច្ចសន្យា',
    conTitle: 'ចំណងជើងកិច្ចសន្យា',
    conParty: 'ភាគីពាក់ព័ន្ធ / បុគ្គលិក',
    conStart: 'ថ្ងៃចាប់ផ្តើម',
    conEnd: 'ថ្ងៃបញ្ចប់',
    conValue: 'តម្លៃកិច្ចសន្យា',
    conExpiringSoon: 'ជិតផុតកំណត់',
    conImportExcel: '📥 នាំចូល Excel កិច្ចសន្យា',

    // ===== INVENTORY =====
    invAdd: '+ បន្ថែមទំនិញ',
    invTotalItems: 'មុខទំនិញសរុប',
    invValue: 'តម្លៃស្តុកសរុប',
    invQty: 'បរិមាណ',
    invMin: 'អប្បបរមា',
    invMax: 'អតិបរមា',
    invPrice: 'តម្លៃឯកតា',
    invLowBadge: 'ស្តុកទាប',
    invOutBadge: 'អស់ស្តុក',
    invNormalBadge: 'ធម្មតា',
    invMovement: 'ចលនាស្តុក',
    invMovementType: 'ប្រភេទចលនា',
    invReference: 'លេខយោង',
    invStockIn: 'នាំចូលស្តុក (+)',
    invStockOut: 'បញ្ចេញស្តុក (-)',

    // ===== VEHICLES =====
    vehAdd: '+ បន្ថែមការថែទាំរថយន្ត',
    vehTitle: 'ការតាមដាន និងថែទាំរថយន្ត',
    vehDriver: 'អ្នកបើកបរ',
    vehPlate: 'ស្លាកលេខរថយន្ត',
    vehType: 'ប្រភេទរថយន្ត',
    vehMaintType: 'ប្រភេទសេវាថែទាំ',
    vehOdometer: 'គីឡូម៉ែត្រ (Km)',
    vehIssueDate: 'ថ្ងៃរាយការណ៍ / ជួសជុល',
    vehProblem: 'បញ្ហា / ការងារថែទាំ',
    vehCost: 'ចំណាយជួសជុល ($)',
    vehTotalReports: 'កំណត់ត្រាសរុប',
    vehGood: 'ស្ថានភាពល្អ',
    vehMinorIssue: 'មានបញ្ហាតិចតួច',
    vehBroken: 'រថយន្តខូច / បន្ទាន់',

    // ===== SUPPLIERS & PURCHASE ORDERS =====
    supAdd: '+ បន្ថែមអ្នកផ្គត់ផ្គង់',
    supCompanyName: 'ឈ្មោះក្រុមហ៊ុនផ្គត់ផ្គង់',
    supContactPerson: 'អ្នកទំនាក់ទំនង',
    supCategory: 'ប្រភេទផ្គត់ផ្គង់',
    supPaymentTerms: 'លក្ខខណ្ឌទូទាត់',
    supTaxId: 'លេខអត្តសញ្ញាណកម្មសារពើពន្ធ (VAT/TIN)',
    poAdd: '+ បង្កើតការបញ្ជាទិញ',
    poCode: 'លេខ PO',
    poSupplier: 'អ្នកផ្គត់ផ្គង់',
    poItems: 'ចំនួនមុខទំនិញ',
    poTotal: 'ទឹកប្រាក់សរុប ($)',
    poPaymentTerms: 'លក្ខខណ្ឌទូទាត់',
    poExpectedDate: 'ថ្ងៃរំពឹងទទួលទំនិញ',

    // ===== REPORTS =====
    repStatistics: 'ស្ថិតិរួម',
    repTotalPayrolls: 'ប្រាក់ខែសរុប',
    repTitle: 'មជ្ឈមណ្ឌលរបាយការណ៍',
    repSubtitle: 'ជ្រើសរើសរបាយការណ៍ដើម្បីទាញយកជា Excel ឬ PDF',

    // ===== AUDIT =====
    auditUser: 'អ្នកប្រើ',
    auditAction: 'សកម្មភាព',
    auditModule: 'ម៉ូឌុល',
    auditDetails: 'ព័ត៌មានលម្អិត',
    auditClear: 'សម្អាតកំណត់ត្រា',

    // ===== SETTINGS =====
    setCompanyInfo: 'ព័ត៌មានក្រុមហ៊ុន និង Logo',
    setUploadLogo: 'ផ្ទុក Logo',
    setCompanyLogo: 'Logo ក្រុមហ៊ុន',
    setLogoFormat: 'PNG, JPG · អតិបរមា 2MB',
    setCompanyName: 'ឈ្មោះក្រុមហ៊ុន (ខ្មែរ)',
    setCompanyNameEn: 'ឈ្មោះក្រុមហ៊ុន (អង់គ្លេស)',
    setUsersManagement: 'គ្រប់គ្រងគណនីអ្នកប្រើ',
    setAddUser: '+ បន្ថែមអ្នកប្រើ',
    setChangePassword: 'ប្តូរពាក្យសម្ងាត់',
    setProtected: 'ការពារ',
    setBackupRestore: 'បម្រុងទុក និងស្តារទិន្នន័យ (Backup & Restore)',
    setExportBackup: 'នាំចេញ Backup (JSON)',
    setImportBackup: 'នាំចូល Backup (JSON)',
    setResetAll: 'កំណត់ទិន្នន័យឡើងវិញទាំងអស់',

    // ===== STATUS =====
    stActive: 'សកម្ម',
    stInactive: 'អសកម្ម',
    stProbation: 'សាកល្បង',
    stOnLeave: 'ឈប់សម្រាក',
    stPending: 'រង់ចាំ',
    stApproved: 'អនុម័ត',
    stRejected: 'បដិសេធ',
    stPresent: 'មានវត្តមាន',
    stLate: 'យឺត',
    stAbsent: 'អវត្តមាន',
    stPaid: 'បានបង់',
    stDraft: 'ព្រាង',
    stOrdered: 'បានបញ្ជាទិញ',
    stPartialReceived: 'ទទួលបានខ្លះ',
    stReceived: 'បានទទួល',
    stInStock: 'ក្នុងស្តុក',
    stInUse: 'កំពុងប្រើប្រាស់',
    stInTransfer: 'កំពុងផ្ទេរ',
    stMaintenance: 'កំពុងជួសជុល',
    stReserved: 'បានកក់ទុក',
    stRetired: 'ឈប់ប្រើប្រាស់',
    stLost: 'បាត់បង់',
    stDamaged: 'ខូចខាត',
    stDisposed: 'បោះបង់',
    stTerminated: 'បញ្ចប់កិច្ចសន្យា',
    stResigned: 'លាឈប់',
    stCancelled: 'បានបោះបង់',
    stExpired: 'ផុតកំណត់',
    stNormal: 'ធម្មតា',
    stLow: 'ស្តុកទាប',
    stOut: 'អស់ស្តុក'
  },
  en: {
    // ===== APP / LOGIN / SESSION =====
    appTitle: 'HR & Admin Management System',
    loadingText: 'Processing...',
    sessionWarningText: 'Session will expire in',
    seconds: 'sec',
    extendBtn: 'Extend',
    loginSubtitle: 'Enterprise Workforce & Logistics Console',
    loginUserLabel: 'Username or Email',
    loginUserPlaceholder: 'Enter username or email...',
    loginPassLabel: 'Password',
    loginPassPlaceholder: 'Enter password...',
    loginBtn: 'Sign In',
    loginFooter: 'Secured Session · Auto-Save Enabled',
    loginInvalid: 'Invalid username or password',
    brandSubtitle: 'Management Suite',
    darkModeTitle: 'Toggle Light / Dark Mode',
    notificationsTitle: 'Notifications',
    notifEmpty: 'No new notifications',
    notifPendingLeave: 'Pending leave requests',
    notifLowStock: 'Low stock inventory items',
    notifExpiringContracts: 'Expiring contracts',
    notifViewAll: 'Click to review',
    roleSuperAdmin: 'Super Admin',
    roleHrManager: 'HR Manager',
    roleAccountant: 'Accountant',
    roleLeader: 'Team Leader',
    roleStaff: 'Staff',

    // ===== SIDEBAR =====
    dashboard: 'Dashboard',
    employees: 'Employee Master',
    orgchart: 'Organization Chart',
    organization: 'Organization',
    positions: 'Positions & Grades',
    attendance: 'Attendance',
    leave: 'Leave',
    payroll: 'Payroll',
    budgets: 'Budgets & Expenses',
    notifications: 'Notifications',
    documents: 'Documents',
    assets: 'Assets',
    assetDashboard: 'Asset Dashboard',
    assetHistory: 'Asset History',
    assetIssues: 'Issue & Transfer',
    contracts: 'Contracts',
    vehicles: 'Vehicle Maintenance',
    inventory: 'Inventory',
    suppliers: 'Suppliers',
    purchase: 'Purchase Orders',
    reports: 'Reports',
    audit: 'Audit Log',
    settings: 'Settings',

    // ===== SECTIONS =====
    sectionMain: 'MAIN',
    sectionHR: 'HR MANAGEMENT',
    sectionOps: 'OPERATIONS',
    sectionAdmin: 'ADMINISTRATION',
    sectionLogistics: 'LOGISTICS',
    sectionSystem: 'SYSTEM',

    // ===== PAGE TITLES =====
    pageDashboard: '📊 Dashboard',
    pageDashboardSub: 'Overview & Key Metrics',
    pageEmployees: '👥 Employee Master',
    pageEmployeesSub: 'Manage All Employee Records',
    pageOrgchart: '🌳 Organization Chart',
    pageOrgchartSub: 'Reporting Hierarchy & Structure',
    pageOrganization: '🏢 Organization',
    pageOrganizationSub: 'Companies, Branches, Departments & Teams',
    pagePositions: '💼 Positions & Grades',
    pagePositionsSub: 'Job Positions & Salary Grades',
    pageAttendance: '⏰ Attendance',
    pageAttendanceSub: 'Track Check-In, Check-Out, Late & Overtime',
    pageLeave: '🏖️ Leave Management',
    pageLeaveSub: 'Leave Requests & Approvals',
    pagePayroll: '💰 Payroll',
    pagePayrollSub: 'Calculate Salaries, Deductions & Net Pay',
    pageBudgets: '💳 Budget & Expense Management',
    pageBudgetsSub: 'Budget Plans, Real Spend Tracking & Variance Control',
    pageNotifications: '🔔 Auto-Notification Center',
    pageNotificationsSub: 'Automated Alerts for Budgets, Stock, Contracts & Warranties',
    quickSearchBtn: 'Quick Search',
    pageDocuments: '📁 Documents',
    pageDocumentsSub: 'Store & Categorize Employee Documents',
    pageAssets: '💼 Assets',
    pageAssetsSub: 'Company Assets & Equipment Registry',
    pageAssetDashboard: '📊 Asset Dashboard',
    pageAssetDashboardSub: 'Asset Valuation, Conditions & Status Summary',
    pageAssetHistory: '📜 Asset History',
    pageAssetHistorySub: 'Complete Asset Lifecycle & Transfer Logs',
    pageAssetIssues: '📤 Issue / Transfer / Return Assets',
    pageAssetIssuesSub: 'Manage Issues, Transfers, Repairs & Stock Counts',
    pageContracts: '📝 Contracts',
    pageContractsSub: 'Employment & Vendor Contracts',
    pageVehicles: '🔧 Vehicle Maintenance',
    pageVehiclesSub: 'Fleet Issues, Repairs & Service Tracking',
    pageInventory: '📦 Inventory',
    pageInventorySub: 'Stock Levels & In/Out Movements',
    pageSuppliers: '🏭 Suppliers',
    pageSuppliersSub: 'Vendor & Supplier Directory',
    pagePurchase: '🛒 Purchase Orders',
    pagePurchaseSub: 'Manage Purchase Requests & Orders',
    pageReports: '📈 Reports',
    pageReportsSub: 'Export Excel & PDF Analytical Reports',
    pageAudit: '🔒 Audit Log',
    pageAuditSub: 'System Activity & Security Trail',
    pageSettings: '⚙️ Settings',
    pageSettingsSub: 'Company Profile, Users & Backup Controls',

    // ===== COMMON =====
    today: 'Today',
    logout: 'Logout',
    save: 'Save',
    cancel: 'Cancel',
    close: 'Close',
    delete: 'Delete',
    edit: 'Edit',
    add: 'Add',
    create: 'Create',
    update: 'Update',
    search: 'Search',
    status: 'Status',
    actions: 'Actions',
    salary: 'Salary',
    employee: 'Employee',
    department: 'Department',
    position: 'Position',
    date: 'Date',
    notes: 'Notes',
    remarks: 'Remarks',
    confirm: 'Confirm',
    approve: 'Approve',
    reject: 'Reject',
    export: 'Export',
    import: 'Import',
    print: 'Print',
    download: 'Download',
    upload: 'Upload',
    preview: 'Preview',
    filter: 'Filter',
    all: 'All',
    active: 'Active',
    total: 'Total',
    employees_plural: 'Employees',
    yes: 'Yes',
    no: 'No',
    none: 'None',
    back: 'Back',
    next: 'Next',
    prev: 'Previous',
    resetFilter: 'Reset Filter',
    selectPrompt: '-- Select --',
    code: 'Code',
    name: 'Name',
    phone: 'Phone',
    email: 'Email',
    address: 'Address',
    category: 'Category',
    unit: 'Unit',
    location: 'Location',
    price: 'Price',
    totalValue: 'Total Value',
    createdAt: 'Created At',
    excelBtn: '📊 Excel',
    pdfBtn: '📕 PDF',
    savedMsg: 'Saved successfully',
    addedMsg: 'Added successfully',
    updatedMsg: 'Updated successfully',
    deletedMsg: 'Deleted successfully',
    fillRequired: 'Please fill in required fields',
    noPermission: 'You do not have permission for this action',
    justNow: 'just now',
    minAgo: 'm ago',
    hourAgo: 'h ago',
    dayAgo: 'd ago',
    yearsUnit: 'yrs',
    monthsUnit: 'mos',
    lessThanMonth: 'Under 1 mo',
    view: 'View',
    saveChanges: 'Save Changes',
    deleteConfirm: 'Are you sure you want to delete this item?',

    // ===== DASHBOARD =====
    dashTotalEmp: 'Total Employees',
    dashActiveEmp: 'Active',
    dashDept: 'Departments',
    dashBranch: 'Branches',
    dashTotalSalary: 'Total Salary',
    dashPending: 'Pending',
    dashMonthly: 'Monthly',
    dashLowStock: 'Low Stock',
    dashNeedOrder: 'Need Order',
    dashEnough: 'Sufficient',
    dashPendingLeave: 'Pending Leaves',
    dashPendingPO: 'Pending POs',
    dashActiveContract: 'Active Contracts',
    dashClick: 'View',
    dashEmpByDept: '📊 Employees by Department',
    dashAttendance7d: '📈 Daily Attendance (7 days)',
    dashPendingLeaves: '📋 Pending Leaves',
    dashViewAll: 'View All',
    dashRecentActivity: '🕒 Recent Activity',
    dashNoPendingLeave: 'No pending leave requests',
    dashNoActivity: 'No recent activity yet',
    dashTotalAssets: 'Total Assets',
    dashVehicles: 'Tracked Vehicles',

    // ===== EMPLOYEE MASTER =====
    empSearch: '🔍 Search name or employee ID...',
    empAllStatus: 'All Statuses',
    empAllTypes: 'All Employment Types',
    empProbation: 'Probation',
    empOnLeave: 'On Leave',
    empPerPage: 'per page',
    empAdd: '+ Add Employee',
    empBulkTransfer: '🔄 Bulk Transfer',
    empImportExcel: '📥 Import Excel',
    empPhoto: 'Photo',
    empID: 'Employee ID',
    empCode: 'Code',
    empName: 'Name',
    empDept: 'Department',
    empPosition: 'Position',
    empGender: 'Gender',
    empHireDate: 'Hire Date',
    empServiceYears: 'Service Tenure',
    empStatus: 'Status',
    empActions: 'Actions',
    empNoData: 'No data available',
    empShowing: 'Showing',
    empOf: 'of',
    empTabBasic: 'Basic Info',
    empTabContact: 'Contact',
    empTabWork: 'Work',
    empTabSalary: 'Salary & Insurance',
    empTabBank: 'Bank',
    empTabDriver: 'Driving & Fleet',
    empTabEmergency: 'Emergency Contact',
    empTabFamily: 'Family & History',
    empTabDocs: 'Documents',
    empNewTitle: '➕ Add New Employee',
    empEditTitle: '✏️ Edit Employee',
    empProfileTitle: '👤 Employee Profile',
    empPrintProfile: '🖨️ Print Profile',
    empPrintContract: '📜 1-Year Contract (PDF)',
    empFirstName: 'First Name',
    empLastName: 'Last Name',
    empFullName: 'Full Name',
    empDOB: 'Date of Birth',
    empNationalId: 'National ID',
    empIdStatus: 'National ID Status',
    empIdExpiry: 'National ID Expiry',
    empMaritalStatus: 'Marital Status',
    empEmploymentType: 'Employment Type',
    empBranch: 'Branch',
    empDivision: 'Division',
    empTeam: 'Team',
    empGrade: 'Job Grade',
    empManager: 'Direct Manager',
    empRouteType: 'Route Type',
    empTruckType: 'Truck / Vehicle Type',
    empLicenseNo: 'Driver License No.',
    empLicenseStatus: 'License Status',
    empLicenseExpiry: 'License Expiry',
    empPlateNo: 'Plate Number',
    empBankName: 'Bank Name',
    empBankAccount: 'Bank Account No.',
    empEmergencyName: 'Emergency Contact Name',
    empEmergencyRel: 'Relationship',
    empEmergencyPhone: 'Emergency Phone',
    empEducation: 'Education',
    empSkills: 'Skills',
    empHistory: 'Employment History',
    empSons: 'Sons',
    empDaughters: 'Daughters',

    // ===== ORGANIZATION & POSITIONS =====
    orgCompanies: 'Companies',
    orgBranches: 'Branches',
    orgDepartments: 'Departments',
    orgDivisions: 'Divisions',
    orgTeams: 'Teams',
    orgPositions: 'Positions',
    posTitle: 'Position Title',
    posCount: 'Headcount',
    jobGrades: 'Job Grades',
    posLevel: 'Level',
    gradeMinSalary: 'Min Salary',
    gradeMaxSalary: 'Max Salary',

    // ===== ATTENDANCE =====
    attCheckInAll: '✅ Check In All',
    attCheckOutAll: '🔴 Check Out All',
    attCheckIn: 'Check In',
    attCheckOut: 'Check Out',
    attLate: 'Late (min)',
    attOT: 'Overtime (min)',
    attEmployee: 'Employee',
    attDepartment: 'Department',

    // ===== LEAVE =====
    leaveManageTypes: '⚙️ Manage Leave Types',
    leaveRequest: '+ Request Leave',
    leaveType: 'Leave Type',
    leaveStart: 'Start Date',
    leaveEnd: 'End Date',
    leaveDays: 'Days',
    leaveStatus: 'Status',
    leaveReason: 'Reason',
    leavePaid: 'Paid',
    leaveUnpaid: 'Unpaid',
    leaveMaxDays: 'Max Days',

    // ===== PAYROLL =====
    payMonth: 'Month',
    payYear: 'Year',
    payCalculate: '⚡ Calculate Payroll',
    payID: 'ID',
    payName: 'Name',
    payGender: 'Gender',
    payHireDate: 'Hire Date',
    payPosition: 'Position',
    payBase: 'Base Salary',
    payDeduction: 'Deduction',
    payGross: 'Gross Salary',
    payTotalDeduct: 'Total Deduction',
    payNet: 'Net Salary',
    payFingerprint: 'Fingerprint',
    payMale: 'Male',
    payFemale: 'Female',
    payClickCalculate: 'Click "Calculate Payroll" to generate',

    // ===== DOCUMENTS =====
    docTitle: 'Document Management',
    docSelectEmp: 'Select Employee',
    docCategory: 'Document Category',
    docFile: 'File',
    docUploadBtn: '📤 Upload Document',
    docAllCategories: 'All Categories',
    docNoDocs: 'No documents uploaded yet',

    // ===== ASSETS =====
    assetAdd: '+ Add Asset',
    assetCode: 'Asset ID',
    assetName: 'Asset Name',
    assetCategory: 'Category',
    assetBrandModel: 'Brand / Model',
    assetSerial: 'Serial Number',
    assetCondition: 'Condition',
    assetHolder: 'Current Holder',
    assetIssue: '📤 Issue Asset',
    assetReturn: '📥 Return Asset',
    assetTransfer: '🔄 Transfer Asset',
    assetWarranty: 'Warranty Expiry',
    assetPurchaseDate: 'Purchase Date',
    assetPurchasePrice: 'Purchase Price',

    // ===== CONTRACTS =====
    conAdd: '+ Add Contract',
    conType: 'Contract Type',
    conTitle: 'Contract Title',
    conParty: 'Employee / Party',
    conStart: 'Start Date',
    conEnd: 'End Date',
    conValue: 'Contract Value',
    conExpiringSoon: 'Expiring Soon',
    conImportExcel: '📥 Import Excel Contracts',

    // ===== INVENTORY =====
    invAdd: '+ Add Inventory Item',
    invTotalItems: 'Total Items',
    invValue: 'Total Stock Value',
    invQty: 'Quantity',
    invMin: 'Min Stock',
    invMax: 'Max Stock',
    invPrice: 'Unit Price',
    invLowBadge: 'Low Stock',
    invOutBadge: 'Out of Stock',
    invNormalBadge: 'Normal',
    invMovement: 'Stock Movement',
    invMovementType: 'Movement Type',
    invReference: 'Reference No.',
    invStockIn: 'Stock In (+)',
    invStockOut: 'Stock Out (-)',

    // ===== VEHICLES =====
    vehAdd: '+ Add Maintenance Record',
    vehTitle: 'Vehicle Maintenance & Fleet Log',
    vehDriver: 'Driver',
    vehPlate: 'Plate Number',
    vehType: 'Vehicle Type',
    vehMaintType: 'Service Type',
    vehOdometer: 'Odometer (Km)',
    vehIssueDate: 'Report / Service Date',
    vehProblem: 'Issue / Maintenance Notes',
    vehCost: 'Repair Cost ($)',
    vehTotalReports: 'Total Records',
    vehGood: 'Good Condition',
    vehMinorIssue: 'Minor Issue',
    vehBroken: 'Out of Service',

    // ===== SUPPLIERS & PURCHASE ORDERS =====
    supAdd: '+ Add Supplier',
    supCompanyName: 'Supplier Company Name',
    supContactPerson: 'Contact Person',
    supCategory: 'Supplier Category',
    supPaymentTerms: 'Payment Terms',
    supTaxId: 'Tax ID / VAT',
    poAdd: '+ Create PO',
    poCode: 'PO Code',
    poSupplier: 'Supplier',
    poItems: 'Item Count',
    poTotal: 'Total ($)',
    poPaymentTerms: 'Payment Terms',
    poExpectedDate: 'Expected Delivery Date',

    // ===== REPORTS =====
    repStatistics: 'Summary Statistics',
    repTotalPayrolls: 'Total Payrolls',
    repTitle: 'Reports Center',
    repSubtitle: 'Select any report to export as Excel or PDF',

    // ===== AUDIT =====
    auditUser: 'User',
    auditAction: 'Action',
    auditModule: 'Module',
    auditDetails: 'Details',
    auditClear: 'Clear Logs',

    // ===== SETTINGS =====
    setCompanyInfo: 'Company Information & Logo',
    setUploadLogo: 'Upload Logo',
    setCompanyLogo: 'Company Logo',
    setLogoFormat: 'PNG, JPG · Max 2MB',
    setCompanyName: 'Company Name (Khmer)',
    setCompanyNameEn: 'Company Name (English)',
    setUsersManagement: 'Users Management',
    setAddUser: '+ Add User',
    setChangePassword: 'Change Password',
    setProtected: 'Protected',
    setBackupRestore: 'Backup & Restore',
    setExportBackup: 'Export Backup (JSON)',
    setImportBackup: 'Import Backup (JSON)',
    setResetAll: 'Reset All Data',

    // ===== STATUS =====
    stActive: 'Active',
    stInactive: 'Inactive',
    stProbation: 'Probation',
    stOnLeave: 'On Leave',
    stPending: 'Pending',
    stApproved: 'Approved',
    stRejected: 'Rejected',
    stPresent: 'Present',
    stLate: 'Late',
    stAbsent: 'Absent',
    stPaid: 'Paid',
    stDraft: 'Draft',
    stOrdered: 'Ordered',
    stPartialReceived: 'Partially Received',
    stReceived: 'Received',
    stInStock: 'In Stock',
    stInUse: 'In Use',
    stInTransfer: 'In Transfer',
    stMaintenance: 'Under Repair',
    stReserved: 'Reserved',
    stRetired: 'Retired',
    stLost: 'Lost',
    stDamaged: 'Damaged',
    stDisposed: 'Disposed',
    stTerminated: 'Terminated',
    stResigned: 'Resigned',
    stCancelled: 'Cancelled',
    stExpired: 'Expired',
    stNormal: 'Normal',
    stLow: 'Low Stock',
    stOut: 'Out of Stock'
  }
};

// =====================================================
// BILINGUAL MASTER REFERENCE CATALOGS (ប្រភេទទិន្នន័យស្តង់ដារ)
// =====================================================
const MASTER_CATALOGS = {
  gender: [
    { code: 'M', name_km: 'ប្រុស', name_en: 'Male' },
    { code: 'F', name_km: 'ស្រី', name_en: 'Female' }
  ],
  maritalStatus: [
    { code: 'single', name_km: 'នៅលីវ', name_en: 'Single' },
    { code: 'married', name_km: 'រៀបការរួច', name_en: 'Married' },
    { code: 'divorced', name_km: 'លែងលះ', name_en: 'Divorced' },
    { code: 'widowed', name_km: 'មេម៉ាយ / ពោះម៉ាយ', name_en: 'Widowed' }
  ],
  idStatus: [
    { code: 'valid', name_km: 'មានសុពលភាព', name_en: 'Valid' },
    { code: 'expired', name_km: 'ផុតកំណត់', name_en: 'Expired' },
    { code: 'renewing', name_km: 'កំពុងបន្តថ្មី', name_en: 'Renewing' },
    { code: 'lost', name_km: 'បាត់បង់', name_en: 'Lost' }
  ],
  licenseStatus: [
    { code: 'none', name_km: 'គ្មានប័ណ្ណ', name_en: 'None' },
    { code: 'valid', name_km: 'មានសុពលភាព', name_en: 'Valid' },
    { code: 'expired', name_km: 'ផុតកំណត់', name_en: 'Expired' },
    { code: 'pending', name_km: 'កំពុងរង់ចាំ / កំពុងធ្វើ', name_en: 'Pending' },
    { code: 'suspended', name_km: 'ត្រូវបានផ្អាក', name_en: 'Suspended' }
  ],
  relationship: [
    { code: 'Father', name_km: 'ឪពុក', name_en: 'Father' },
    { code: 'Mother', name_km: 'ម្តាយ', name_en: 'Mother' },
    { code: 'Spouse', name_km: 'ប្តី / ប្រពន្ធ', name_en: 'Spouse' },
    { code: 'Sibling', name_km: 'បងប្អូន', name_en: 'Sibling' },
    { code: 'Child', name_km: 'កូន', name_en: 'Child' },
    { code: 'Relative', name_km: 'សាច់ញាតិ', name_en: 'Relative' },
    { code: 'Friend', name_km: 'មិត្តភក្តិ', name_en: 'Friend' }
  ],
  educationLevel: [
    { code: 'Primary', name_km: 'បឋមសិក្សា', name_en: 'Primary School' },
    { code: 'High School', name_km: 'មធ្យមសិក្សាទុតិយភូមិ', name_en: 'High School' },
    { code: 'Vocational', name_km: 'បណ្តុះបណ្តាលវិជ្ជាជីវៈ', name_en: 'Vocational Training' },
    { code: 'Associate', name_km: 'បរិញ្ញាបត្ររង', name_en: 'Associate Degree' },
    { code: 'Bachelor', name_km: 'បរិញ្ញាបត្រ', name_en: 'Bachelor Degree' },
    { code: 'Master', name_km: 'អនុបណ្ឌិត', name_en: 'Master Degree' },
    { code: 'PhD', name_km: 'បណ្ឌិត', name_en: 'Doctorate (PhD)' }
  ],
  employmentType: [
    { code: 'full_time', name_km: 'ពេញម៉ោង', name_en: 'Full-Time' },
    { code: 'part_time', name_km: 'ក្រៅម៉ោង', name_en: 'Part-Time' },
    { code: 'contract', name_km: 'កិច្ចសន្យាមានកំណត់', name_en: 'Fixed-Term Contract' },
    { code: 'probation', name_km: 'សាកល្បងការងារ', name_en: 'Probation' },
    { code: 'intern', name_km: 'កម្មសិក្សាការី', name_en: 'Internship' },
    { code: 'seasonal', name_km: 'តាមរដូវកាល', name_en: 'Seasonal' }
  ],
  empStatus: [
    { code: 'active', name_km: 'សកម្ម', name_en: 'Active' },
    { code: 'probation', name_km: 'សាកល្បង', name_en: 'Probation' },
    { code: 'on_leave', name_km: 'ឈប់សម្រាក', name_en: 'On Leave' },
    { code: 'resigned', name_km: 'លាឈប់', name_en: 'Resigned' },
    { code: 'terminated', name_km: 'បញ្ចប់ការងារ', name_en: 'Terminated' }
  ],
  routeType: [
    { code: 'long', name_km: 'ផ្លូវឆ្ងាយ (តាមខេត្ត)', name_en: 'Long-Haul (Provincial)' },
    { code: 'short', name_km: 'ផ្លូវជិត (ក្នុងក្រុង)', name_en: 'Short-Haul (City)' },
    { code: 'local', name_km: 'ដឹកជញ្ជូនក្នុងតំបន់', name_en: 'Local Delivery' },
    { code: 'cross_border', name_km: 'ដឹកជញ្ជូនឆ្លងដែន', name_en: 'Cross-Border' },
    { code: 'express', name_km: 'ដឹកជញ្ជូនរហ័ស', name_en: 'Express Route' }
  ],
  truckType: [
    { code: '6_wheels', name_km: 'រថយន្ត ៦ កង់', name_en: '6-Wheel Truck' },
    { code: '10_wheels', name_km: 'រថយន្ត ១០ កង់', name_en: '10-Wheel Truck' },
    { code: '12_wheels', name_km: 'រថយន្ត ១២ កង់', name_en: '12-Wheel Truck' },
    { code: 'trailer_18', name_km: 'រថយន្តសណ្តោង (១៨ កង់)', name_en: '18-Wheel Trailer' },
    { code: 'container', name_km: 'រថយន្តកុងតឺន័រ', name_en: 'Container Truck' },
    { code: 'pickup', name_km: 'រថយន្តភីកអាប់ (Pickup)', name_en: 'Pickup Truck' },
    { code: 'van', name_km: 'រថយន្តវ៉ែន (Van)', name_en: 'Cargo Van' },
    { code: 'forklift', name_km: 'រថយន្តលើកទំនិញ (Forklift)', name_en: 'Forklift' },
    { code: 'other', name_km: 'រថយន្តផ្សេងៗ', name_en: 'Other Vehicle' }
  ],
  docCategory: [
    { code: 'cv', name_km: 'ប្រវត្តិរូប (CV)', name_en: 'CV / Resume', icon: '📄', color: '#3b82f6' },
    { code: 'contract', name_km: 'កិច្ចសន្យាការងារ', name_en: 'Employment Contract', icon: '📝', color: '#8b5cf6' },
    { code: 'certificate', name_km: 'សញ្ញាបត្រ / វិញ្ញាបនបត្រ', name_en: 'Certificate / Diploma', icon: '🎓', color: '#10b981' },
    { code: 'id', name_km: 'អត្តសញ្ញាណប័ណ្ណ / លិខិតឆ្លងដែន', name_en: 'National ID / Passport', icon: '🪪', color: '#f59e0b' },
    { code: 'license', name_km: 'ប័ណ្ណបើកបរ', name_en: 'Driver License', icon: '🚗', color: '#ec4899' },
    { code: 'medical', name_km: 'លិខិតពិនិត្យសុខភាព', name_en: 'Medical Certificate', icon: '🏥', color: '#14b8a6' },
    { code: 'tax_nssf', name_km: 'ប័ណ្ណ ប.ស.ស / ពន្ធដារ', name_en: 'NSSF & Tax Card', icon: '🧾', color: '#0ea5e9' },
    { code: 'work_permit', name_km: 'ប័ណ្ណការងារ / វីសា', name_en: 'Work Permit / Visa', icon: '🛂', color: '#6366f1' },
    { code: 'warning', name_km: 'លិខិតព្រមាន / វាយតម្លៃ', name_en: 'Warning / Evaluation', icon: '⚠️', color: '#f97316' },
    { code: 'other', name_km: 'ឯកសារផ្សេងៗ', name_en: 'Other Documents', icon: '📎', color: '#64748b' }
  ],
  contractType: [
    { code: 'Employment', name_km: 'កិច្ចសន្យាការងារគ្មានកំណត់ (UDC)', name_en: 'Undetermined Duration (UDC)' },
    { code: 'Fixed-Term', name_km: 'កិច្ចសន្យាការងារមានកំណត់ (FDC)', name_en: 'Fixed-Term Contract (FDC)' },
    { code: 'Probation', name_km: 'កិច្ចសន្យាសាកល្បងការងារ', name_en: 'Probation Contract' },
    { code: 'Supply', name_km: 'កិច្ចសន្យាផ្គត់ផ្គង់ទំនិញ', name_en: 'Supply Agreement' },
    { code: 'Lease', name_km: 'កិច្ចសន្យាជួលទីតាំង / ឧបករណ៍', name_en: 'Lease Agreement' },
    { code: 'Service', name_km: 'កិច្ចសន្យាសេវាកម្ម', name_en: 'Service Agreement' },
    { code: 'Transport', name_km: 'កិច្ចសន្យាដឹកជញ្ជូន', name_en: 'Transport Agreement' },
    { code: 'Maintenance', name_km: 'កិច្ចសន្យាថែទាំប្រព័ន្ធ / រថយន្ត', name_en: 'Maintenance Agreement' },
    { code: 'NDA', name_km: 'កិច្ចព្រមព្រៀងរក្សាការសម្ងាត់ (NDA)', name_en: 'Non-Disclosure Agreement (NDA)' },
    { code: 'Other', name_km: 'កិច្ចសន្យាផ្សេងៗ', name_en: 'Other Contract' }
  ],
  inventoryCategory: [
    { code: 'Stationery', name_km: 'សម្ភារៈការិយាល័យ', name_en: 'Stationery', icon: '✏️' },
    { code: 'Printer', name_km: 'ទឹកថ្នាំ និងម៉ាស៊ីនព្រីន', name_en: 'Printer & Ink', icon: '🖨️' },
    { code: 'IT Equipment', name_km: 'សម្ភារៈព័ត៌មានវិទ្យា (IT)', name_en: 'IT Equipment', icon: '💻' },
    { code: 'Safety', name_km: 'ឧបករណ៍សុវត្ថិភាព', name_en: 'Safety Gear', icon: '🦺' },
    { code: 'Beverage', name_km: 'ទឹក និងភេសជ្ជៈ', name_en: 'Food & Beverage', icon: '☕' },
    { code: 'Household', name_km: 'សម្ភារៈប្រើប្រាស់ប្រចាំថ្ងៃ', name_en: 'Household Supplies', icon: '🧴' },
    { code: 'Electrical', name_km: 'សម្ភារៈអគ្គិសនី', name_en: 'Electrical', icon: '💡' },
    { code: 'Vehicle Parts', name_km: 'គ្រឿងបន្លាស់រថយន្ត', name_en: 'Vehicle Parts', icon: '🛞' },
    { code: 'Fuel & Lubricants', name_km: 'ប្រេងឥន្ធនៈ និងប្រេងម៉ាស៊ីន', name_en: 'Fuel & Lubricants', icon: '⛽' },
    { code: 'Construction', name_km: 'សម្ភារៈសំណង់', name_en: 'Construction', icon: '🧱' },
    { code: 'Cleaning', name_km: 'សម្ភារៈសម្អាត', name_en: 'Cleaning Supplies', icon: '🧹' },
    { code: 'Packaging', name_km: 'សម្ភារៈវេចខ្ចប់', name_en: 'Packaging', icon: '📦' },
    { code: 'Tools & Hardware', name_km: 'ឧបករណ៍ជាង និងគ្រឿងដែក', name_en: 'Tools & Hardware', icon: '🔧' },
    { code: 'Medical & First Aid', name_km: 'សម្ភារៈសង្គ្រោះបឋម', name_en: 'Medical & First Aid', icon: '🩺' },
    { code: 'General', name_km: 'សម្ភារៈទូទៅ', name_en: 'General Supplies', icon: '📋' }
  ],
  inventoryUnit: [
    { code: 'Piece', name_km: 'គ្រឿង / ដុំ', name_en: 'Piece' },
    { code: 'Box', name_km: 'ប្រអប់', name_en: 'Box' },
    { code: 'Ream', name_km: 'រ៉ែម (ក្រដាស)', name_en: 'Ream' },
    { code: 'Pack', name_km: 'កញ្ចប់', name_en: 'Pack' },
    { code: 'Pair', name_km: 'គូ', name_en: 'Pair' },
    { code: 'Set', name_km: 'ឈុត', name_en: 'Set' },
    { code: 'Roll', name_km: 'រមូរ / ដុំ', name_en: 'Roll' },
    { code: 'Bottle', name_km: 'ដប', name_en: 'Bottle' },
    { code: 'Bag', name_km: 'បាវ / ថង់', name_en: 'Bag' },
    { code: 'Can', name_km: 'កំប៉ុង / ធុង', name_en: 'Can' },
    { code: 'Carton', name_km: 'កេស', name_en: 'Carton' },
    { code: 'Sheet', name_km: 'សន្លឹក', name_en: 'Sheet' },
    { code: 'Kg', name_km: 'គីឡូក្រាម (Kg)', name_en: 'Kilogram (Kg)' },
    { code: 'Litre', name_km: 'លីត្រ (L)', name_en: 'Litre (L)' },
    { code: 'm³', name_km: 'ម៉ែត្រគូប (m³)', name_en: 'Cubic Meter (m³)' }
  ],
  stockMovementType: [
    { code: 'in', name_km: 'នាំចូលស្តុក (+)', name_en: 'Stock In (+)' },
    { code: 'out', name_km: 'បញ្ចេញប្រើប្រាស់ (-)', name_en: 'Stock Out (-)' },
    { code: 'adjustment', name_km: 'កែតម្រូវបរិមាណ', name_en: 'Stock Adjustment' },
    { code: 'return', name_km: 'ប្រគល់ចូលស្តុកវិញ (+)', name_en: 'Return to Stock (+)' },
    { code: 'transfer', name_km: 'ផ្ទេរស្តុករវាងឃ្លាំង (-)', name_en: 'Warehouse Transfer (-)' },
    { code: 'damaged', name_km: 'ខូចខាត / បាត់បង់ (-)', name_en: 'Damaged / Write-Off (-)' },
    { code: 'opening', name_km: 'ស្តុកដើមគ្រា', name_en: 'Opening Balance' }
  ],
  assetCategoryGroup: [
    { code: 'IT Equipment', name_km: '1. សម្ភារៈបច្ចេកវិទ្យាព័ត៌មាន (IT Equipment)', name_en: '1. IT Equipment' },
    { code: 'Office Equipment', name_km: '2. សម្ភារៈការិយាល័យ (Office Equipment)', name_en: '2. Office Equipment' },
    { code: 'Communication', name_km: '3. សម្ភារៈទំនាក់ទំនង (Communication)', name_en: '3. Communication Equipment' },
    { code: 'Truck & Tractor Head', name_km: '4A. ក្បាលរថយន្ត (Truck & Tractor Head)', name_en: '4A. Truck & Tractor Head' },
    { code: 'Trailer & Chassis', name_km: '4B. រ៉ឺម៉ក និងសាស៊ី (Trailer & Chassis)', name_en: '4B. Trailer & Chassis' },
    { code: 'Heavy Equipment', name_km: '4C. គ្រឿងចក្រធុនធ្ងន់ (Heavy Equipment)', name_en: '4C. Heavy Equipment' },
    { code: 'Vehicle/Operation', name_km: '5. គ្រឿងបរិក្ខារយានយន្ត (Vehicle Equipment)', name_en: '5. Vehicle Equipment & Accessories' },
    { code: 'Maintenance & Workshop', name_km: '6. សម្ភារៈជួសជុល និងយានដ្ឋាន (Workshop)', name_en: '6. Maintenance & Workshop Equipment' },
    { code: 'Spare Parts & Consumables', name_km: '7. គ្រឿងបន្លាស់ និងសម្ភារៈប្រើប្រាស់ (Spare Parts)', name_en: '7. Spare Parts & Consumables' },
    { code: 'Safety/Uniform', name_km: '8. សម្ភារៈសុវត្ថិភាព និងឯកសណ្ឋាន (Safety & Uniform)', name_en: '8. Safety & Uniform' },
    { code: 'Warehouse Equipment', name_km: '9. សម្ភារៈឃ្លាំង និងលើកដាក់ទំនិញ (Warehouse)', name_en: '9. Warehouse & Loading Equipment' },
    { code: 'Facilities', name_km: '10. សម្ភារៈអគារ និងអនាម័យ (Facility & Cleaning)', name_en: '10. Facility & Cleaning Equipment' },
    { code: 'Truck Head', name_km: 'ក្បាលឡានកុងតឺន័រ', name_en: 'Container Truck Head' },
    { code: 'Container Chassis', name_km: 'រម៉កដឹកទូរកុងតឺន័រ', name_en: 'Container Chassis' }
  ],
  assetAction: [
    { code: 'created', name_km: 'បង្កើតសម្ភារៈថ្មី', name_en: 'Created' },
    { code: 'updated', name_km: 'កែប្រែព័ត៌មាន', name_en: 'Updated' },
    { code: 'issued', name_km: 'ប្រគល់ជូនបុគ្គលិក', name_en: 'Issued' },
    { code: 'returned', name_km: 'ប្រគល់ត្រឡប់ចូលស្តុក', name_en: 'Returned' },
    { code: 'transferred', name_km: 'ផ្ទេរទីតាំង / អ្នកកាន់', name_en: 'Transferred' },
    { code: 'lost', name_km: 'រាយការណ៍បាត់បង់', name_en: 'Reported Lost' },
    { code: 'damaged', name_km: 'រាយការណ៍ខូចខាត', name_en: 'Reported Damaged' },
    { code: 'repaired', name_km: 'កត់ត្រាជួសជុល', name_en: 'Maintenance' },
    { code: 'disposed', name_km: 'បោះបង់ចោល', name_en: 'Disposed' },
    { code: 'counted', name_km: 'រាប់ផ្ទៀងផ្ទាត់ស្តុក', name_en: 'Stock Counted' }
  ],
  vehicleStatus: [
    { code: 'good', name_km: 'ល្អ (ដំណើរការធម្មតា)', name_en: 'Good (Operational)', badge: 'badge-green', color: '#16a34a' },
    { code: 'minor_issue', name_km: 'មានបញ្ហាតិចតួច', name_en: 'Minor Issue', badge: 'badge-yellow', color: '#eab308' },
    { code: 'in_maintenance', name_km: 'កំពុងជួសជុលនៅយានដ្ឋាន', name_en: 'In Maintenance', badge: 'badge-blue', color: '#3b82f6' },
    { code: 'broken', name_km: 'ខូច (ផ្អាកប្រើប្រាស់)', name_en: 'Broken / Out of Service', badge: 'badge-red', color: '#dc2626' },
    { code: 'inactive', name_km: 'ផ្អាកដំណើរការ', name_en: 'Inactive', badge: 'badge-gray', color: '#64748b' }
  ],
  vehicleMaintenanceType: [
    { code: 'daily_check', name_km: 'ត្រួតពិនិត្យប្រចាំថ្ងៃ', name_en: 'Daily Inspection' },
    { code: 'oil_change', name_km: 'ប្តូរប្រេងម៉ាស៊ីន និងតម្រង', name_en: 'Oil & Filter Change' },
    { code: 'tire_service', name_km: 'ប្តូរ ឬប៉ះកង់រថយន្ត', name_en: 'Tire & Alignment' },
    { code: 'brake_engine', name_km: 'ជួសជុលហ្វ្រាំង និងម៉ាស៊ីន', name_en: 'Brake & Engine Repair' },
    { code: 'electrical_ac', name_km: 'ប្រព័ន្ធភ្លើង និងម៉ាស៊ីនត្រជាក់', name_en: 'Electrical & A/C' },
    { code: 'body_paint', name_km: 'ជួសជុលតួ និងថ្នាំពណ៌', name_en: 'Body & Paint' },
    { code: 'emergency_repair', name_km: 'ជួសជុលបន្ទាន់តាមផ្លូវ', name_en: 'Emergency Roadside Repair' },
    { code: 'other', name_km: 'សេវាថែទាំផ្សេងៗ', name_en: 'Other Maintenance' }
  ],
  supplierCategory: [
    { code: 'General', name_km: 'ផ្គត់ផ្គង់ទូទៅ', name_en: 'General Supply' },
    { code: 'IT & Office', name_km: 'សម្ភារៈ IT និងការិយាល័យ', name_en: 'IT & Office Equipment' },
    { code: 'Vehicle & Parts', name_km: 'គ្រឿងបន្លាស់ និងយានដ្ឋាន', name_en: 'Vehicle & Spare Parts' },
    { code: 'Fuel & Lubricants', name_km: 'ប្រេងឥន្ធនៈ និងប្រេងរំអិល', name_en: 'Fuel & Lubricants' },
    { code: 'Safety Equipment', name_km: 'ឧបករណ៍សុវត្ថិភាព', name_en: 'Safety Equipment' },
    { code: 'Stationery & Printing', name_km: 'ក្រដាស និងរោងពុម្ព', name_en: 'Stationery & Printing' },
    { code: 'Construction & Facilities', name_km: 'សំណង់ និងថែទាំអគារ', name_en: 'Construction & Facilities' },
    { code: 'Services', name_km: 'សេវាកម្មវិជ្ជាជីវៈ', name_en: 'Professional Services' }
  ],
  paymentTerms: [
    { code: 'cod', name_km: 'ទូទាត់ពេលទទួលទំនិញ (COD)', name_en: 'Cash on Delivery (COD)' },
    { code: 'net15', name_km: 'ទូទាត់ក្នុងរយៈពេល ១៥ ថ្ងៃ', name_en: 'Net 15 Days' },
    { code: 'net30', name_km: 'ទូទាត់ក្នុងរយៈពេល ៣០ ថ្ងៃ', name_en: 'Net 30 Days' },
    { code: 'net60', name_km: 'ទូទាត់ក្នុងរយៈពេល ៦០ ថ្ងៃ', name_en: 'Net 60 Days' },
    { code: 'advance', name_km: 'ទូទាត់ប្រាក់កក់ជាមុន', name_en: 'Advance Payment' }
  ],
  poStatus: [
    { code: 'pending', name_km: 'រង់ចាំអនុម័ត', name_en: 'Pending' },
    { code: 'approved', name_km: 'បានអនុម័ត', name_en: 'Approved' },
    { code: 'ordered', name_km: 'បានបញ្ជាទិញ', name_en: 'Ordered' },
    { code: 'partial_received', name_km: 'ទទួលបានខ្លះ', name_en: 'Partially Received' },
    { code: 'received', name_km: 'ទទួលបានគ្រប់ចំនួន', name_en: 'Received' },
    { code: 'cancelled', name_km: 'បានបោះបង់', name_en: 'Cancelled' }
  ]
};

const DOC_CATEGORIES = MASTER_CATALOGS.docCategory;
const INVENTORY_CATEGORIES = MASTER_CATALOGS.inventoryCategory;
const INVENTORY_UNITS = MASTER_CATALOGS.inventoryUnit;
const STOCK_MOVEMENT_TYPES = MASTER_CATALOGS.stockMovementType;

let currentLang = localStorage.getItem('hr_lang') || 'km';

function t(key) {
  return TRANSLATIONS[currentLang]?.[key] || TRANSLATIONS['km']?.[key] || key;
}

function locName(item) {
  if (!item) return '-';
  if (typeof item === 'string') return item;
  return currentLang === 'km'
    ? (item.name_km || item.name || item.name_en || '-')
    : (item.name_en || item.name || item.name_km || '-');
}

function locTitle(item) {
  if (!item) return '-';
  if (typeof item === 'string') return item;
  return currentLang === 'km'
    ? (item.title_km || item.title || item.title_en || '-')
    : (item.title_en || item.title || item.title_km || '-');
}

function getDateLocale() {
  return currentLang === 'km' ? 'km-KH' : 'en-GB';
}

function formatCurrentDateText() {
  try {
    return new Date().toLocaleDateString(getDateLocale(), { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  } catch (e) {
    return new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  }
}

function getCatalogItem(list, value) {
  if (!value || !Array.isArray(list)) return null;
  const v = String(value).trim();
  const vl = v.toLowerCase();
  return list.find(x =>
    x.code === v ||
    String(x.code || '').toLowerCase() === vl ||
    x.name === v ||
    x.name_km === v ||
    x.name_en === v
  ) || null;
}

function getCatalogLabel(list, value, fallback = '') {
  if (!value) return fallback || '-';
  const item = getCatalogItem(list, value);
  return item ? locName(item) : (fallback || String(value));
}

function renderCatalogOptions(list, selectedValue = '', includeIcon = false, emptyLabel = '') {
  let html = emptyLabel ? `<option value="">${escapeHtml(emptyLabel)}</option>` : '';
  let matched = !selectedValue;
  (list || []).forEach(item => {
    const isSel = selectedValue && (item.code === selectedValue || item.name_km === selectedValue || item.name_en === selectedValue);
    if (isSel) matched = true;
    const prefix = includeIcon && item.icon ? item.icon + ' ' : '';
    html += `<option value="${escapeHtml(item.code)}" ${isSel ? 'selected' : ''}>${escapeHtml(prefix + locName(item))}</option>`;
  });
  if (selectedValue && !matched) {
    html += `<option value="${escapeHtml(selectedValue)}" selected>${escapeHtml(selectedValue)}</option>`;
  }
  return html;
}

function getDocCategory(cat) {
  const aliases = { id_card: 'id', certificates: 'certificate', contracts: 'contract' };
  const normalized = aliases[cat] || cat || 'other';
  return getCatalogItem(DOC_CATEGORIES, normalized) || DOC_CATEGORIES[DOC_CATEGORIES.length - 1];
}

function getServiceDuration(hireDate) {
  if (!hireDate) return { years: 0, months: 0, days: 0 };
  const start = new Date(hireDate);
  const now = new Date();
  if (isNaN(start.getTime())) return { years: 0, months: 0, days: 0 };
  let years = now.getFullYear() - start.getFullYear();
  let months = now.getMonth() - start.getMonth();
  let days = now.getDate() - start.getDate();
  if (days < 0) { months -= 1; days += 30; }
  if (months < 0) { years -= 1; months += 12; }
  if (years < 0) return { years: 0, months: 0, days: 0 };
  return { years, months, days };
}

function normalizeVehicleStatus(status) {
  const s = String(status || '').trim();
  const map = {
    'ល្អ': 'good',
    'មានបញ្ហាតិចតួច': 'minor_issue',
    'ខូច': 'broken',
    'កំពុងជួសជុល': 'in_maintenance',
    'អសកម្ម': 'inactive'
  };
  return map[s] || (getCatalogItem(MASTER_CATALOGS.vehicleStatus, s)?.code || 'good');
}

function locAssetAction(action) {
  return getCatalogLabel(MASTER_CATALOGS.assetAction, action, action || '-');
}

function locAssetCondition(code) {
  const obj = DB.assetConditions.find(x => x.code === code || x.name === code);
  return obj ? locName(obj) : (code || '-');
}

function locAssetStatus(code) {
  const obj = DB.assetStatuses.find(x => x.code === code || x.name === code);
  return obj ? locName(obj) : (code || '-');
}

function applyStaticTranslations() {
  document.documentElement.lang = currentLang;
  document.title = t('appTitle');

  document.querySelectorAll('[data-i18n]').forEach(el => {
    const key = el.getAttribute('data-i18n');
    if (key) el.textContent = t(key);
  });
  document.querySelectorAll('[data-i18n-placeholder]').forEach(el => {
    const key = el.getAttribute('data-i18n-placeholder');
    if (key) el.placeholder = t(key);
  });
  document.querySelectorAll('[data-i18n-title]').forEach(el => {
    const key = el.getAttribute('data-i18n-title');
    if (key) el.title = t(key);
  });

  document.querySelectorAll('.lang-btn').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.lang === currentLang);
  });

  document.querySelectorAll('.sidebar-link').forEach(link => {
    const page = link.getAttribute('data-page');
    if (page && t(page)) {
      const spans = link.querySelectorAll('span');
      if (spans[1]) spans[1].textContent = t(page);
    }
  });

  const sectionTitles = document.querySelectorAll('.section-title');
  const sectionKeys = ['sectionMain', 'sectionHR', 'sectionOps', 'sectionAdmin', 'sectionLogistics', 'sectionSystem'];
  sectionTitles.forEach((el, i) => {
    if (sectionKeys[i]) el.textContent = t(sectionKeys[i]);
  });

  const logoutBtn = document.querySelector('button[onclick="doLogout()"]');
  if (logoutBtn) logoutBtn.innerHTML = '🚪 ' + t('logout');

  const dateEl = document.getElementById('currentDate');
  if (dateEl) dateEl.textContent = formatCurrentDateText();

  const roleEl = document.getElementById('userRole');
  if (roleEl && typeof currentUser !== 'undefined' && currentUser) {
    roleEl.textContent = typeof getRoleLabel === 'function' ? getRoleLabel(currentUser.role) : currentUser.role;
  }
}

function setLanguage(lang) {
  currentLang = lang === 'en' ? 'en' : 'km';
  localStorage.setItem('hr_lang', currentLang);
  applyStaticTranslations();

  const currentPage = document.querySelector('.sidebar-link.active')?.getAttribute('data-page');
  if (currentPage && typeof showPage === 'function') {
    showPage(currentPage);
  }
  toast(currentLang === 'km' ? '✅ បានប្តូរទៅភាសាខ្មែរ' : '✅ Switched to English');
}

function initLanguage() {
  currentLang = localStorage.getItem('hr_lang') || 'km';
  applyStaticTranslations();
}

// =====================================================
// DATABASE
// =====================================================
const DEFAULT_ASSET_CONDITIONS = [
  { code: 'new', name: 'ថ្មី', name_km: 'ថ្មី', name_en: 'New', color: '#16a34a' },
  { code: 'good', name: 'ល្អ', name_km: 'ល្អ', name_en: 'Good', color: '#22c55e' },
  { code: 'fair', name: 'មធ្យម', name_km: 'មធ្យម', name_en: 'Fair', color: '#eab308' },
  { code: 'needs_inspection', name: 'ត្រូវត្រួតពិនិត្យ', name_km: 'ត្រូវត្រួតពិនិត្យ', name_en: 'Needs Inspection', color: '#f59e0b' },
  { code: 'damaged', name: 'ខូច', name_km: 'ខូច', name_en: 'Damaged', color: '#f97316' },
  { code: 'under_repair', name: 'កំពុងជួសជុល', name_km: 'កំពុងជួសជុល', name_en: 'Under Repair', color: '#3b82f6' },
  { code: 'lost', name: 'បាត់', name_km: 'បាត់', name_en: 'Lost', color: '#ef4444' },
  { code: 'disposed', name: 'បោះបង់', name_km: 'បោះបង់', name_en: 'Disposed', color: '#64748b' }
];

const DEFAULT_ASSET_STATUSES = [
  { code: 'in_stock', name: 'ក្នុងស្តុក', name_km: 'ក្នុងស្តុក', name_en: 'In Stock', color: '#3b82f6' },
  { code: 'in_use', name: 'កំពុងប្រើប្រាស់', name_km: 'កំពុងប្រើប្រាស់', name_en: 'In Use', color: '#16a34a' },
  { code: 'in_transfer', name: 'កំពុងផ្ទេរ', name_km: 'កំពុងផ្ទេរ', name_en: 'In Transfer', color: '#eab308' },
  { code: 'reserved', name: 'បានកក់ទុក', name_km: 'បានកក់ទុក', name_en: 'Reserved', color: '#8b5cf6' },
  { code: 'under_repair', name: 'កំពុងជួសជុល', name_km: 'កំពុងជួសជុល', name_en: 'Under Repair', color: '#f97316' },
  { code: 'retired', name: 'ឈប់ប្រើប្រាស់', name_km: 'ឈប់ប្រើប្រាស់', name_en: 'Retired', color: '#475569' },
  { code: 'lost', name: 'បាត់បង់', name_km: 'បាត់បង់', name_en: 'Lost', color: '#ef4444' },
  { code: 'damaged', name: 'ខូចខាត', name_km: 'ខូចខាត', name_en: 'Damaged', color: '#dc2626' },
  { code: 'disposed', name: 'បោះបង់', name_km: 'បោះបង់', name_en: 'Disposed', color: '#64748b' }
];

const DEFAULT_ASSET_CATEGORIES = [
  // 1. IT Equipment
  { code: 'IT-LAP', name: 'Laptop', name_km: 'Laptop (កុំព្យូទ័រយួរដៃ)', name_en: 'Laptop', group: 'IT Equipment', icon: '💻' },
  { code: 'IT-DES', name: 'Desktop Computer', name_km: 'Desktop Computer (កុំព្យូទ័រលើតុ)', name_en: 'Desktop Computer', group: 'IT Equipment', icon: '🖥️' },
  { code: 'IT-MON', name: 'Monitor', name_km: 'Monitor (អេក្រង់កុំព្យូទ័រ)', name_en: 'Monitor', group: 'IT Equipment', icon: '🖥️' },
  { code: 'IT-PRN', name: 'Printer', name_km: 'Printer (ម៉ាស៊ីនបោះពុម្ព)', name_en: 'Printer', group: 'IT Equipment', icon: '🖨️' },
  { code: 'IT-SCN', name: 'Scanner', name_km: 'Scanner (ម៉ាស៊ីនស្កេន)', name_en: 'Scanner', group: 'IT Equipment', icon: '📠' },
  { code: 'IT-SVR', name: 'Server', name_km: 'Server (ម៉ាស៊ីនមេ)', name_en: 'Server', group: 'IT Equipment', icon: '🖧' },
  { code: 'IT-UPS', name: 'UPS', name_km: 'UPS (ឧបករណ៍ផ្គត់ផ្គង់ថាមពលបម្រុង)', name_en: 'UPS', group: 'IT Equipment', icon: '🔋' },
  { code: 'IT-RTR', name: 'Router', name_km: 'Router (ឧបករណ៍បញ្ជូនអ៊ីនធឺណិត)', name_en: 'Router', group: 'IT Equipment', icon: '📡' },
  { code: 'IT-SWT', name: 'Network Switch', name_km: 'Network Switch (ឧបករណ៍បណ្តាញ)', name_en: 'Network Switch', group: 'IT Equipment', icon: '🔌' },
  { code: 'IT-KBM', name: 'Keyboard / Mouse', name_km: 'Keyboard / Mouse', name_en: 'Keyboard / Mouse', group: 'IT Equipment', icon: '⌨️' },
  { code: 'IT-HDD', name: 'External Hard Drive', name_km: 'External Hard Drive', name_en: 'External Hard Drive', group: 'IT Equipment', icon: '💾' },
  { code: 'IT-PRJ', name: 'Projector', name_km: 'Projector (ម៉ាស៊ីនបញ្ចាំងស្លាយ)', name_en: 'Projector', group: 'IT Equipment', icon: '📽️' },
  { code: 'IT-NVR', name: 'CCTV / NVR / DVR', name_km: 'CCTV / NVR / DVR', name_en: 'CCTV / NVR / DVR', group: 'IT Equipment', icon: '📹' },
  { code: 'IT-WAP', name: 'Wi-Fi Access Point', name_km: 'Wi-Fi Access Point', name_en: 'Wi-Fi Access Point', group: 'IT Equipment', icon: '📶' },
  { code: 'IT-BCS', name: 'Barcode Scanner', name_km: 'Barcode Scanner', name_en: 'Barcode Scanner', group: 'IT Equipment', icon: '🔫' },
  { code: 'IT-TAB', name: 'Tablet', name_km: 'Tablet (ថេប្លេត)', name_en: 'Tablet', group: 'IT Equipment', icon: '📲' },
  { code: 'IT-CAM', name: 'CCTV Camera', name_km: 'CCTV Camera (កាមេរ៉ាសុវត្ថិភាព)', name_en: 'CCTV Camera', group: 'IT Equipment', icon: '📹' },
  { code: 'IT-ADP', name: 'Adapter / Charger', name_km: 'Adapter / Charger (ដុំសាកភ្លើង)', name_en: 'Adapter / Charger', group: 'IT Equipment', icon: '🔌' },

  // 2. Office Equipment
  { code: 'OF-DSK', name: 'Desk', name_km: 'Desk (តុធ្វើការ)', name_en: 'Desk', group: 'Office Equipment', icon: '🪑' },
  { code: 'OF-CHR', name: 'Office Chair', name_km: 'Office Chair (កៅអីការិយាល័យ)', name_en: 'Office Chair', group: 'Office Equipment', icon: '💺' },
  { code: 'OF-CAB', name: 'Cabinet', name_km: 'Cabinet (ទូដាក់ឯកសារ)', name_en: 'Cabinet', group: 'Office Equipment', icon: '🗄️' },
  { code: 'OF-TBL', name: 'Meeting Table', name_km: 'Meeting Table (តុប្រជុំ)', name_en: 'Meeting Table', group: 'Office Equipment', icon: '🪑' },
  { code: 'OF-SOF', name: 'Sofa', name_km: 'Sofa (សាឡុង)', name_en: 'Sofa', group: 'Office Equipment', icon: '🛋️' },
  { code: 'OF-BSH', name: 'Bookshelf', name_km: 'Bookshelf (ធ្នើដាក់សៀវភៅ)', name_en: 'Bookshelf', group: 'Office Equipment', icon: '📚' },
  { code: 'OF-FLC', name: 'Filing Cabinet', name_km: 'Filing Cabinet (ទូដាក់ឯកសារ)', name_en: 'Filing Cabinet', group: 'Office Equipment', icon: '🗄️' },
  { code: 'OF-WBD', name: 'Whiteboard', name_km: 'Whiteboard (ក្តារស)', name_en: 'Whiteboard', group: 'Office Equipment', icon: '📝' },
  { code: 'OF-PSC', name: 'Projector Screen', name_km: 'Projector Screen (ផ្ទាំងបញ្ចាំង)', name_en: 'Projector Screen', group: 'Office Equipment', icon: '🖼️' },
  { code: 'OF-SAF', name: 'Safe Box', name_km: 'Safe Box (ទូដែកដាក់ប្រាក់)', name_en: 'Safe Box', group: 'Office Equipment', icon: '🔐' },
  { code: 'OF-SHR', name: 'Paper Shredder', name_km: 'Paper Shredder (ម៉ាស៊ីនកាត់ឯកសារ)', name_en: 'Paper Shredder', group: 'Office Equipment', icon: '📄' },
  { code: 'OF-WDP', name: 'Water Dispenser', name_km: 'Water Dispenser (ម៉ាស៊ីនទឹក)', name_en: 'Water Dispenser', group: 'Office Equipment', icon: '🚰' },
  { code: 'OF-REF', name: 'Refrigerator', name_km: 'Refrigerator (ទូទឹកកក)', name_en: 'Refrigerator', group: 'Office Equipment', icon: '🧊' },
  { code: 'OF-AC', name: 'Air Conditioner', name_km: 'Air Conditioner (ម៉ាស៊ីនត្រជាក់)', name_en: 'Air Conditioner', group: 'Office Equipment', icon: '❄️' },
  { code: 'OF-FAN', name: 'Electric Fan', name_km: 'Electric Fan (កង្ហារ)', name_en: 'Electric Fan', group: 'Office Equipment', icon: '🌀' },
  { code: 'OF-PRJ', name: 'Projector', name_km: 'Projector (ម៉ាស៊ីនបញ្ចាំងស្លាយ)', name_en: 'Projector', group: 'Office Equipment', icon: '📽️' },

  // 3. Communication Equipment
  { code: 'CM-PHN', name: 'Mobile Phone', name_km: 'Mobile Phone (ទូរស័ព្ទដៃ)', name_en: 'Mobile Phone', group: 'Communication', icon: '📱' },
  { code: 'CM-SIM', name: 'SIM Card', name_km: 'SIM Card (ស៊ីមកាត)', name_en: 'SIM Card', group: 'Communication', icon: '📞' },
  { code: 'CM-TEL', name: 'Telephone', name_km: 'Telephone (ទូរស័ព្ទការិយាល័យ)', name_en: 'Telephone', group: 'Communication', icon: '☎️' },
  { code: 'CM-WTP', name: 'Walkie-Talkie', name_km: 'Walkie-Talkie (វិទ្យុទាក់ទង)', name_en: 'Walkie-Talkie', group: 'Communication', icon: '📻' },
  { code: 'CM-TWR', name: 'Two-Way Radio', name_km: 'Two-Way Radio (ឧបករណ៍ទាក់ទង)', name_en: 'Two-Way Radio', group: 'Communication', icon: '📻' },
  { code: 'CM-GPS', name: 'GPS Tracker', name_km: 'GPS Tracker (ឧបករណ៍តាមដានទីតាំង)', name_en: 'GPS Tracker', group: 'Communication', icon: '🛰️' },
  { code: 'CM-ANT', name: 'Radio Antenna', name_km: 'Radio Antenna (អង់តែន)', name_en: 'Radio Antenna', group: 'Communication', icon: '📡' },
  { code: 'CM-HDS', name: 'Communication Headset', name_km: 'Communication Headset (កាសទាក់ទង)', name_en: 'Communication Headset', group: 'Communication', icon: '🎧' },

  // 4A. Truck & Tractor Head
  { code: 'VH-CNT', name: 'Container Truck', name_km: 'Container Truck (ឡានកុងតឺន័រ)', name_en: 'Container Truck', group: 'Truck & Tractor Head', icon: '🚛' },
  { code: 'VH-TRH', name: 'Tractor Head', name_km: 'Tractor Head (ក្បាលឡានដឹកទូរកុងតឺន័រ)', name_en: 'Tractor Head', group: 'Truck & Tractor Head', icon: '🚛' },
  { code: 'VH-PMV', name: 'Prime Mover', name_km: 'Prime Mover (ក្បាលរថយន្តអូសរ៉ឺម៉ក)', name_en: 'Prime Mover', group: 'Truck & Tractor Head', icon: '🚛' },
  { code: 'VH-HTK', name: 'Heavy Truck', name_km: 'Heavy Truck (ឡានដឹកទំនិញធុនធ្ងន់)', name_en: 'Heavy Truck', group: 'Truck & Tractor Head', icon: '🚚' },
  { code: 'VH-DMP', name: 'Dump Truck', name_km: 'Dump Truck (ឡានបែន)', name_en: 'Dump Truck', group: 'Truck & Tractor Head', icon: '🚚' },
  { code: 'VH-FLT', name: 'Flatbed Truck', name_km: 'Flatbed Truck (ឡានដឹកទំនិញរាប)', name_en: 'Flatbed Truck', group: 'Truck & Tractor Head', icon: '🚚' },
  { code: 'VH-CRN', name: 'Crane Truck', name_km: 'Crane Truck (ឡានស្ទូច)', name_en: 'Crane Truck', group: 'Truck & Tractor Head', icon: '🏗️' },
  { code: 'VH-WTK', name: 'Water Truck', name_km: 'Water Truck (ឡានដឹកទឹក)', name_en: 'Water Truck', group: 'Truck & Tractor Head', icon: '🚚' },
  { code: 'VH-FTK', name: 'Fuel Tank Truck', name_km: 'Fuel Tank Truck (ឡានដឹកប្រេង)', name_en: 'Fuel Tank Truck', group: 'Truck & Tractor Head', icon: '⛽' },
  { code: 'VH-STK', name: 'Service Truck', name_km: 'Service Truck (ឡានសេវាកម្មជួសជុល)', name_en: 'Service Truck', group: 'Truck & Tractor Head', icon: '🚐' },
  { code: 'VH-PKP', name: 'Pickup Truck', name_km: 'Pickup Truck (ឡាន Pickup)', name_en: 'Pickup Truck', group: 'Truck & Tractor Head', icon: '🛻' },
  { code: 'VH-CAR', name: 'Company Car', name_km: 'Company Car (រថយន្តក្រុមហ៊ុន)', name_en: 'Company Car', group: 'Truck & Tractor Head', icon: '🚗' },
  { code: 'VH-BUS', name: 'Staff Shuttle / Bus', name_km: 'Staff Shuttle / Bus (រថយន្តដឹកបុគ្គលិក)', name_en: 'Staff Shuttle / Bus', group: 'Truck & Tractor Head', icon: '🚌' },

  // 4B. Trailer & Chassis
  { code: 'TR-CNT', name: 'Container Trailer', name_km: 'Container Trailer (រ៉ឺម៉កដឹកទូរកុងតឺន័រ)', name_en: 'Container Trailer', group: 'Trailer & Chassis', icon: '🚛' },
  { code: 'TR-20F', name: '20FT Trailer', name_km: '20FT Trailer (រ៉ឺម៉ក ២០ ហ្វីត)', name_en: '20FT Trailer', group: 'Trailer & Chassis', icon: '🚛' },
  { code: 'TR-40F', name: '40FT Trailer', name_km: '40FT Trailer (រ៉ឺម៉ក ៤០ ហ្វីត)', name_en: '40FT Trailer', group: 'Trailer & Chassis', icon: '🚛' },
  { code: 'TR-SKL', name: 'Skeletal Trailer', name_km: 'Skeletal Trailer (រ៉ឺម៉កសាស៊ី)', name_en: 'Skeletal Trailer', group: 'Trailer & Chassis', icon: '🚛' },
  { code: 'TR-FLT', name: 'Flatbed Trailer', name_km: 'Flatbed Trailer (រ៉ឺម៉ករាប)', name_en: 'Flatbed Trailer', group: 'Trailer & Chassis', icon: '🚛' },
  { code: 'TR-LWB', name: 'Lowbed Trailer', name_km: 'Lowbed Trailer (រ៉ឺម៉កដឹកគ្រឿងចក្រធុនធ្ងន់)', name_en: 'Lowbed Trailer', group: 'Trailer & Chassis', icon: '🚛' },
  { code: 'TR-EXT', name: 'Extendable Trailer', name_km: 'Extendable Trailer (រ៉ឺម៉កពង្រីកប្រវែង)', name_en: 'Extendable Trailer', group: 'Trailer & Chassis', icon: '🚛' },
  { code: 'TR-SDL', name: 'Side Loader Trailer', name_km: 'Side Loader Trailer (រ៉ឺម៉កលើកទូរពីចំហៀង)', name_en: 'Side Loader Trailer', group: 'Trailer & Chassis', icon: '🚛' },
  { code: 'TR-CHS', name: 'Trailer Chassis', name_km: 'Trailer Chassis (តួសាស៊ីរ៉ឺម៉ក)', name_en: 'Trailer Chassis', group: 'Trailer & Chassis', icon: '⚙️' },
  { code: 'TR-AXL', name: 'Trailer Axle', name_km: 'Trailer Axle (អ័ក្សរ៉ឺម៉ក)', name_en: 'Trailer Axle', group: 'Trailer & Chassis', icon: '⚙️' },

  // 4C. Heavy Equipment
  { code: 'HE-RST', name: 'Reach Stacker', name_km: 'Reach Stacker (ម៉ាស៊ីនស្តាក់ឃ័រលើកទូរ)', name_en: 'Reach Stacker', group: 'Heavy Equipment', icon: '🏗️' },
  { code: 'HE-ECH', name: 'Empty Container Handler', name_km: 'Empty Container Handler (ម៉ាស៊ីនលើកទូរទទេ)', name_en: 'Empty Container Handler', group: 'Heavy Equipment', icon: '🏗️' },
  { code: 'HE-FKL', name: 'Forklift', name_km: 'Forklift (រថយន្តលើកទំនិញ)', name_en: 'Forklift', group: 'Heavy Equipment', icon: '🚜' },
  { code: 'HE-HDF', name: 'Heavy Duty Forklift', name_km: 'Heavy Duty Forklift (រថយន្តលើកទំនិញធុនធ្ងន់)', name_en: 'Heavy Duty Forklift', group: 'Heavy Equipment', icon: '🚜' },
  { code: 'HE-CNH', name: 'Container Handler', name_km: 'Container Handler (ម៉ាស៊ីនលើកទូរកុងតឺន័រ)', name_en: 'Container Handler', group: 'Heavy Equipment', icon: '🏗️' },
  { code: 'HE-TPL', name: 'Top Loader', name_km: 'Top Loader (ម៉ាស៊ីនលើកទូរពីខាងលើ)', name_en: 'Top Loader', group: 'Heavy Equipment', icon: '🏗️' },
  { code: 'HE-SDL', name: 'Side Loader', name_km: 'Side Loader (ម៉ាស៊ីនលើកទូរពីចំហៀង)', name_en: 'Side Loader', group: 'Heavy Equipment', icon: '🏗️' },
  { code: 'HE-MCR', name: 'Mobile Crane', name_km: 'Mobile Crane (រថយន្តស្ទូចចល័ត)', name_en: 'Mobile Crane', group: 'Heavy Equipment', icon: '🏗️' },
  { code: 'HE-TCR', name: 'Tower Crane', name_km: 'Tower Crane (ស្ទូចប៉ម)', name_en: 'Tower Crane', group: 'Heavy Equipment', icon: '🏗️' },
  { code: 'HE-EXC', name: 'Excavator', name_km: 'Excavator (អេស្កាវ៉ាទ័រ)', name_en: 'Excavator', group: 'Heavy Equipment', icon: '🚜' },
  { code: 'HE-WLD', name: 'Wheel Loader', name_km: 'Wheel Loader (ម៉ាស៊ីនប៉ែលកង់)', name_en: 'Wheel Loader', group: 'Heavy Equipment', icon: '🚜' },
  { code: 'HE-TTR', name: 'Terminal Tractor', name_km: 'Terminal Tractor (ក្បាលអូសក្នុងទីតាំងចំណតទូរ)', name_en: 'Terminal Tractor', group: 'Heavy Equipment', icon: '🚛' },
  { code: 'HE-CSP', name: 'Container Spreader', name_km: 'Container Spreader (ឧបករណ៍ចាប់លើកទូរ)', name_en: 'Container Spreader', group: 'Heavy Equipment', icon: '🪝' },
  { code: 'HE-GEN', name: 'Generator', name_km: 'Generator (ម៉ាស៊ីនភ្លើង)', name_en: 'Generator', group: 'Heavy Equipment', icon: '⚡' },

  // 5. Vehicle Equipment & Accessories
  { code: 'VH-BAT', name: 'Truck Battery', name_km: 'Truck Battery (អាគុយឡាន)', name_en: 'Truck Battery', group: 'Vehicle/Operation', icon: '🔋' },
  { code: 'VH-TTR', name: 'Truck Tires', name_km: 'Truck Tires (សំបកកង់ឡាន)', name_en: 'Truck Tires', group: 'Vehicle/Operation', icon: '🛞' },
  { code: 'VH-TIR', name: 'Spare Tire', name_km: 'Spare Tire (កង់បម្រុង)', name_en: 'Spare Tire', group: 'Vehicle/Operation', icon: '🛞' },
  { code: 'VH-RIM', name: 'Wheel Rim', name_km: 'Wheel Rim (យ៉ាន់កង់)', name_en: 'Wheel Rim', group: 'Vehicle/Operation', icon: '🛞' },
  { code: 'VH-JCK', name: 'Jack', name_km: 'Jack (ដែកគាស់ឡាន)', name_en: 'Jack', group: 'Vehicle/Operation', icon: '🔧' },
  { code: 'VH-WSP', name: 'Wheel Spanner', name_km: 'Wheel Spanner (សោដោះកង់)', name_en: 'Wheel Spanner', group: 'Vehicle/Operation', icon: '🔧' },
  { code: 'VH-CMP', name: 'Air Compressor', name_km: 'Air Compressor (ម៉ាស៊ីនបូមខ្យល់)', name_en: 'Air Compressor', group: 'Vehicle/Operation', icon: '💨' },
  { code: 'VH-HJK', name: 'Hydraulic Jack', name_km: 'Hydraulic Jack (ដែកគាស់ធារាសាស្ត្រ)', name_en: 'Hydraulic Jack', group: 'Vehicle/Operation', icon: '🔧' },
  { code: 'VH-FRX', name: 'Fire Extinguisher', name_km: 'Fire Extinguisher (បំពង់ពន្លត់អគ្គិភ័យ)', name_en: 'Fire Extinguisher', group: 'Vehicle/Operation', icon: '🧯' },
  { code: 'VH-GPS', name: 'GPS Device', name_km: 'GPS Device (ឧបករណ៍ GPS)', name_en: 'GPS Device', group: 'Vehicle/Operation', icon: '🛰️' },
  { code: 'VH-DSC', name: 'Dash Camera', name_km: 'Dash Camera (កាមេរ៉ាមុខឡាន)', name_en: 'Dash Camera', group: 'Vehicle/Operation', icon: '📷' },
  { code: 'VH-RVC', name: 'Reverse Camera', name_km: 'Reverse Camera (កាមេរ៉ាក្រោយឡាន)', name_en: 'Reverse Camera', group: 'Vehicle/Operation', icon: '📷' },
  { code: 'VH-FTN', name: 'Fuel Tank', name_km: 'Fuel Tank (ធុងប្រេង)', name_en: 'Fuel Tank', group: 'Vehicle/Operation', icon: '⛽' },
  { code: 'VH-HYD', name: 'Hydraulic System', name_km: 'Hydraulic System (ប្រព័ន្ធធារាសាស្ត្រ)', name_en: 'Hydraulic System', group: 'Vehicle/Operation', icon: '⚙️' },
  { code: 'VH-FWC', name: 'Fifth Wheel Coupling', name_km: 'Fifth Wheel Coupling (ឧបករណ៍ភ្ជាប់ក្បាលឡាននិងរ៉ឺម៉ក)', name_en: 'Fifth Wheel Coupling', group: 'Vehicle/Operation', icon: '⚙️' },
  { code: 'VH-ABS', name: 'Air Brake System', name_km: 'Air Brake System (ប្រព័ន្ធហ្វ្រាំងខ្យល់)', name_en: 'Air Brake System', group: 'Vehicle/Operation', icon: '⚙️' },
  { code: 'VH-LNG', name: 'Landing Gear', name_km: 'Landing Gear (ជើងទម្រ Trailer)', name_en: 'Landing Gear', group: 'Vehicle/Operation', icon: '🔩' },
  { code: 'VH-TWL', name: 'Container Twist Lock', name_km: 'Container Twist Lock (ឧបករណ៍ចាក់សោទូរ)', name_en: 'Container Twist Lock', group: 'Vehicle/Operation', icon: '🔒' },
  { code: 'VH-RWT', name: 'Reflective Warning Triangle', name_km: 'Reflective Warning Triangle (ត្រីកោណសញ្ញាព្រមាន)', name_en: 'Reflective Warning Triangle', group: 'Vehicle/Operation', icon: '⚠️' },
  { code: 'VH-FAK', name: 'Vehicle First Aid Kit', name_km: 'Vehicle First Aid Kit (ប្រអប់សង្គ្រោះបឋម)', name_en: 'Vehicle First Aid Kit', group: 'Vehicle/Operation', icon: '🩹' },
  { code: 'VH-TOL', name: 'Tools', name_km: 'ប្រអប់ឧបករណ៍ជាង (Tool Kit)', name_en: 'Tool Kit', group: 'Vehicle/Operation', icon: '🔧' },
  { code: 'VH-SPR', name: 'Spare Parts', name_km: 'គ្រឿងបន្លាស់សំខាន់ៗ', name_en: 'Spare Parts', group: 'Vehicle/Operation', icon: '⚙️' },
  { code: 'VH-EQP', name: 'Equipment', name_km: 'គ្រឿងចក្រ និងឧបករណ៍ប្រតិបត្តិការ', name_en: 'Operations Equipment', group: 'Vehicle/Operation', icon: '🚜' },

  // 6. Maintenance & Workshop Equipment
  { code: 'WS-TBX', name: 'Tool Box', name_km: 'Tool Box (ប្រអប់ដាក់ឧបករណ៍)', name_en: 'Tool Box', group: 'Maintenance & Workshop', icon: '🧰' },
  { code: 'WS-SPN', name: 'Spanner Set', name_km: 'Spanner Set (សំណុំសោ)', name_en: 'Spanner Set', group: 'Maintenance & Workshop', icon: '🔧' },
  { code: 'WS-SCR', name: 'Screwdriver Set', name_km: 'Screwdriver Set (សំណុំទួណឺវីស)', name_en: 'Screwdriver Set', group: 'Maintenance & Workshop', icon: '🪛' },
  { code: 'WS-PLR', name: 'Pliers', name_km: 'Pliers (ដង្កាប់)', name_en: 'Pliers', group: 'Maintenance & Workshop', icon: '🔧' },
  { code: 'WS-HMR', name: 'Hammer', name_km: 'Hammer (ញញួរ)', name_en: 'Hammer', group: 'Maintenance & Workshop', icon: '🔨' },
  { code: 'WS-WLD', name: 'Welding Machine', name_km: 'Welding Machine (ម៉ាស៊ីនផ្សារដែក)', name_en: 'Welding Machine', group: 'Maintenance & Workshop', icon: '⚡' },
  { code: 'WS-GRD', name: 'Grinding Machine', name_km: 'Grinding Machine (ម៉ាស៊ីនកិនដែក)', name_en: 'Grinding Machine', group: 'Maintenance & Workshop', icon: '⚙️' },
  { code: 'WS-DRL', name: 'Drill Machine', name_km: 'Drill Machine (ម៉ាស៊ីនខួង)', name_en: 'Drill Machine', group: 'Maintenance & Workshop', icon: '🔩' },
  { code: 'WS-HLF', name: 'Hydraulic Lift', name_km: 'Hydraulic Lift (ម៉ាស៊ីនលើករថយន្ត)', name_en: 'Hydraulic Lift', group: 'Maintenance & Workshop', icon: '🏗️' },
  { code: 'WS-GRS', name: 'Grease Gun', name_km: 'Grease Gun (កាំភ្លើងបាញ់ខ្លាញ់)', name_en: 'Grease Gun', group: 'Maintenance & Workshop', icon: '🔫' },
  { code: 'WS-OPM', name: 'Oil Pump', name_km: 'Oil Pump (ម៉ាស៊ីនបូមប្រេង)', name_en: 'Oil Pump', group: 'Maintenance & Workshop', icon: '⛽' },
  { code: 'WS-CMP', name: 'Air Compressor', name_km: 'Air Compressor (ម៉ាស៊ីនបូមខ្យល់)', name_en: 'Air Compressor', group: 'Maintenance & Workshop', icon: '💨' },
  { code: 'WS-BCH', name: 'Battery Charger', name_km: 'Battery Charger (ម៉ាស៊ីនសាកអាគុយ)', name_en: 'Battery Charger', group: 'Maintenance & Workshop', icon: '🔋' },
  { code: 'WS-DGS', name: 'Diagnostic Scanner', name_km: 'Diagnostic Scanner (ម៉ាស៊ីនស្កេនកំហុសឡាន)', name_en: 'Diagnostic Scanner', group: 'Maintenance & Workshop', icon: '📱' },
  { code: 'WS-TCH', name: 'Tire Changer', name_km: 'Tire Changer (ម៉ាស៊ីនដោះសំបកកង់)', name_en: 'Tire Changer', group: 'Maintenance & Workshop', icon: '🛞' },
  { code: 'WS-WBL', name: 'Wheel Balancer', name_km: 'Wheel Balancer (ម៉ាស៊ីនថ្លឹងកង់)', name_en: 'Wheel Balancer', group: 'Maintenance & Workshop', icon: '🛞' },
  { code: 'WS-PWS', name: 'Pressure Washer', name_km: 'Pressure Washer (ម៉ាស៊ីនបាញ់ទឹកសម្អាត)', name_en: 'Pressure Washer', group: 'Maintenance & Workshop', icon: '💦' },

  // 7. Spare Parts & Consumables
  { code: 'SP-EOL', name: 'Engine Oil', name_km: 'Engine Oil (ប្រេងម៉ាស៊ីន)', name_en: 'Engine Oil', group: 'Spare Parts & Consumables', icon: '🛢️' },
  { code: 'SP-GOL', name: 'Gear Oil', name_km: 'Gear Oil (ប្រេងប្រអប់លេខ)', name_en: 'Gear Oil', group: 'Spare Parts & Consumables', icon: '🛢️' },
  { code: 'SP-HOL', name: 'Hydraulic Oil', name_km: 'Hydraulic Oil (ប្រេងធារាសាស្ត្រ)', name_en: 'Hydraulic Oil', group: 'Spare Parts & Consumables', icon: '🛢️' },
  { code: 'SP-BFL', name: 'Brake Fluid', name_km: 'Brake Fluid (ប្រេងហ្វ្រាំង)', name_en: 'Brake Fluid', group: 'Spare Parts & Consumables', icon: '🧪' },
  { code: 'SP-CLT', name: 'Coolant', name_km: 'Coolant (ទឹកម៉ាស៊ីន)', name_en: 'Coolant', group: 'Spare Parts & Consumables', icon: '🧪' },
  { code: 'SP-OFL', name: 'Oil Filter', name_km: 'Oil Filter (តម្រងប្រេង)', name_en: 'Oil Filter', group: 'Spare Parts & Consumables', icon: '⚙️' },
  { code: 'SP-AFL', name: 'Air Filter', name_km: 'Air Filter (តម្រងខ្យល់)', name_en: 'Air Filter', group: 'Spare Parts & Consumables', icon: '⚙️' },
  { code: 'SP-FFL', name: 'Fuel Filter', name_km: 'Fuel Filter (តម្រងប្រេងម៉ាស៊ូត)', name_en: 'Fuel Filter', group: 'Spare Parts & Consumables', icon: '⚙️' },
  { code: 'SP-BPD', name: 'Brake Pad', name_km: 'Brake Pad (បន្ទះហ្វ្រាំង)', name_en: 'Brake Pad', group: 'Spare Parts & Consumables', icon: '⚙️' },
  { code: 'SP-BLN', name: 'Brake Lining', name_km: 'Brake Lining (ស្បែកហ្វ្រាំង)', name_en: 'Brake Lining', group: 'Spare Parts & Consumables', icon: '⚙️' },
  { code: 'SP-CPL', name: 'Clutch Plate', name_km: 'Clutch Plate (ចានក្ដាប់)', name_en: 'Clutch Plate', group: 'Spare Parts & Consumables', icon: '⚙️' },
  { code: 'SP-BLT', name: 'Belts', name_km: 'Belts (ខ្សែក្រវាត់ម៉ាស៊ីន)', name_en: 'Belts', group: 'Spare Parts & Consumables', icon: '➰' },
  { code: 'SP-BLB', name: 'Bulbs', name_km: 'Bulbs (អំពូលភ្លើង)', name_en: 'Bulbs', group: 'Spare Parts & Consumables', icon: '💡' },
  { code: 'SP-BRG', name: 'Bearings', name_km: 'Bearings (ប៊ែរីង)', name_en: 'Bearings', group: 'Spare Parts & Consumables', icon: '⚙️' },
  { code: 'SP-NTB', name: 'Nuts & Bolts', name_km: 'Nuts & Bolts (ប៊ូឡុង និងគ្រាប់)', name_en: 'Nuts & Bolts', group: 'Spare Parts & Consumables', icon: '🔩' },
  { code: 'SP-GRS', name: 'Grease', name_km: 'Grease (ខ្លាញ់រំអិល)', name_en: 'Grease', group: 'Spare Parts & Consumables', icon: '🛢️' },
  { code: 'SP-WRD', name: 'Welding Rod', name_km: 'Welding Rod (ដែកផ្សារ)', name_en: 'Welding Rod', group: 'Spare Parts & Consumables', icon: '🥢' },

  // 8. Safety & Uniform
  { code: 'SF-HLM', name: 'Safety Helmet', name_km: 'Safety Helmet (មួកសុវត្ថិភាព)', name_en: 'Safety Helmet', group: 'Safety/Uniform', icon: '⛑️' },
  { code: 'SF-SHO', name: 'Safety Shoes', name_km: 'Safety Shoes (ស្បែកជើងសុវត្ថិភាព)', name_en: 'Safety Shoes', group: 'Safety/Uniform', icon: '👞' },
  { code: 'SF-VST', name: 'Safety Vest', name_km: 'Safety Vest (អាវចំណាំងផ្លាត)', name_en: 'Safety Vest', group: 'Safety/Uniform', icon: '🦺' },
  { code: 'SF-UNI', name: 'Uniform', name_km: 'Uniform (ឯកសណ្ឋាន)', name_en: 'Uniform', group: 'Safety/Uniform', icon: '👕' },
  { code: 'SF-GLV', name: 'Gloves', name_km: 'Gloves (ស្រោមដៃ)', name_en: 'Gloves', group: 'Safety/Uniform', icon: '🧤' },
  { code: 'SF-GOG', name: 'Safety Goggles', name_km: 'Safety Goggles (វ៉ែនតាការពារ)', name_en: 'Safety Goggles', group: 'Safety/Uniform', icon: '🥽' },
  { code: 'SF-MSK', name: 'Face Mask', name_km: 'Face Mask (ម៉ាស់)', name_en: 'Face Mask', group: 'Safety/Uniform', icon: '😷' },
  { code: 'SF-RNC', name: 'Raincoat', name_km: 'Raincoat (អាវភ្លៀង)', name_en: 'Raincoat', group: 'Safety/Uniform', icon: '🧥' },
  { code: 'SF-HRN', name: 'Safety Harness', name_km: 'Safety Harness (ខ្សែក្រវាត់សុវត្ថិភាព)', name_en: 'Safety Harness', group: 'Safety/Uniform', icon: '🪢' },
  { code: 'SF-EAR', name: 'Ear Protection', name_km: 'Ear Protection (ឧបករណ៍ការពារត្រចៀក)', name_en: 'Ear Protection', group: 'Safety/Uniform', icon: '🎧' },
  { code: 'SF-FAK', name: 'First Aid Kit', name_km: 'First Aid Kit (ប្រអប់សង្គ្រោះបឋម)', name_en: 'First Aid Kit', group: 'Safety/Uniform', icon: '🩹' },
  { code: 'SF-FRX', name: 'Fire Extinguisher', name_km: 'Fire Extinguisher (បំពង់ពន្លត់អគ្គិភ័យ)', name_en: 'Fire Extinguisher', group: 'Safety/Uniform', icon: '🧯' },

  // 9. Warehouse & Loading Equipment
  { code: 'WH-PLT', name: 'Pallet', name_km: 'Pallet (ប៉ាឡែត)', name_en: 'Pallet', group: 'Warehouse Equipment', icon: '📦' },
  { code: 'WH-PAL', name: 'Pallet Jack', name_km: 'Pallet Jack (រទេះលើកប៉ាឡែត)', name_en: 'Pallet Jack', group: 'Warehouse Equipment', icon: '🏗️' },
  { code: 'WH-EPT', name: 'Electric Pallet Truck', name_km: 'Electric Pallet Truck (រទេះអគ្គិសនីលើកប៉ាឡែត)', name_en: 'Electric Pallet Truck', group: 'Warehouse Equipment', icon: '🚜' },
  { code: 'WH-HTR', name: 'Hand Trolley', name_km: 'Hand Trolley (រទេះដឹកឥវ៉ាន់)', name_en: 'Hand Trolley', group: 'Warehouse Equipment', icon: '🛒' },
  { code: 'WH-RCK', name: 'Warehouse Rack', name_km: 'Warehouse Rack (ធ្នើដាក់សម្ភារៈ)', name_en: 'Warehouse Rack', group: 'Warehouse Equipment', icon: '🗄️' },
  { code: 'WH-SHF', name: 'Storage Shelf', name_km: 'Storage Shelf (ធ្នើស្តុក)', name_en: 'Storage Shelf', group: 'Warehouse Equipment', icon: '🗄️' },
  { code: 'WH-SCL', name: 'Weighing Scale', name_km: 'Weighing Scale (ជញ្ជីង)', name_en: 'Weighing Scale', group: 'Warehouse Equipment', icon: '⚖️' },
  { code: 'WH-RMP', name: 'Loading Ramp', name_km: 'Loading Ramp (ផ្លូវជម្រាលសម្រាប់ឡើងចុះទំនិញ)', name_en: 'Loading Ramp', group: 'Warehouse Equipment', icon: '📐' },
  { code: 'WH-STP', name: 'Cargo Strap', name_km: 'Cargo Strap (ខ្សែចងទំនិញ)', name_en: 'Cargo Strap', group: 'Warehouse Equipment', icon: '🎗️' },
  { code: 'WH-LSL', name: 'Lifting Sling', name_km: 'Lifting Sling (ខ្សែលើកទំនិញ)', name_en: 'Lifting Sling', group: 'Warehouse Equipment', icon: '🪢' },
  { code: 'WH-CHB', name: 'Chain Block', name_km: 'Chain Block (ឧបករណ៍ស្ទូចដៃ)', name_en: 'Chain Block', group: 'Warehouse Equipment', icon: '⛓️' },
  { code: 'WH-LHK', name: 'Lifting Hook', name_km: 'Lifting Hook (ទំពក់លើកទំនិញ)', name_en: 'Lifting Hook', group: 'Warehouse Equipment', icon: '🪝' },

  // 10. Facility & Cleaning Equipment
  { code: 'FC-GEN', name: 'Generator', name_km: 'Generator (ម៉ាស៊ីនភ្លើង)', name_en: 'Generator', group: 'Facilities', icon: '⚡' },
  { code: 'FC-WPM', name: 'Water Pump', name_km: 'Water Pump (ម៉ាស៊ីនបូមទឹក)', name_en: 'Water Pump', group: 'Facilities', icon: '🚰' },
  { code: 'FC-WTN', name: 'Water Tank', name_km: 'Water Tank (ធុងទឹក)', name_en: 'Water Tank', group: 'Facilities', icon: '🛢️' },
  { code: 'FC-CAM', name: 'CCTV Camera', name_km: 'CCTV Camera (កាមេរ៉ាសុវត្ថិភាព)', name_en: 'CCTV Camera', group: 'Facilities', icon: '📹' },
  { code: 'FC-FAL', name: 'Fire Alarm', name_km: 'Fire Alarm (ប្រព័ន្ធសំឡេងអាសន្ន)', name_en: 'Fire Alarm', group: 'Facilities', icon: '🚨' },
  { code: 'FC-FHS', name: 'Fire Hose', name_km: 'Fire Hose (ទុយោពន្លត់អគ្គិភ័យ)', name_en: 'Fire Hose', group: 'Facilities', icon: '🧯' },
  { code: 'FC-VAC', name: 'Vacuum Cleaner', name_km: 'Vacuum Cleaner (ម៉ាស៊ីនបូមធូលី)', name_en: 'Vacuum Cleaner', group: 'Facilities', icon: '🧹' },
  { code: 'FC-FCM', name: 'Floor Cleaning Machine', name_km: 'Floor Cleaning Machine (ម៉ាស៊ីនសម្អាតកម្រាល)', name_en: 'Floor Cleaning Machine', group: 'Facilities', icon: '🧹' },
  { code: 'FC-TRB', name: 'Trash Bin', name_km: 'Trash Bin (ធុងសំរាម)', name_en: 'Trash Bin', group: 'Facilities', icon: '🗑️' },
  { code: 'FC-LDR', name: 'Ladder', name_km: 'Ladder (ជណ្ដើរ)', name_en: 'Ladder', group: 'Facilities', icon: '🪜' },
  { code: 'FC-ELT', name: 'Electrical Tools', name_km: 'Electrical Tools (ឧបករណ៍អគ្គិសនី)', name_en: 'Electrical Tools', group: 'Facilities', icon: '🔌' },
  { code: 'FC-EXC', name: 'Extension Cable', name_km: 'Extension Cable (ខ្សែភ្លើងបន្ថែម)', name_en: 'Extension Cable', group: 'Facilities', icon: '🔌' }
];

const DEFAULT_ASSET_LOCATIONS = [
  { code: 'HQ', name: 'Head Office', name_km: 'ការិយាល័យកណ្តាល (HQ)', name_en: 'Head Office', parent_id: null, type: 'office' },
  { code: 'HQ-FIN', name: 'Finance Department', name_km: 'ផ្នែកហិរញ្ញវត្ថុ និងគណនេយ្យ', name_en: 'Finance Department', parent_id: 1, type: 'department' },
  { code: 'HQ-HR', name: 'HR Department', name_km: 'ផ្នែកធនធានមនុស្ស (HR)', name_en: 'HR Department', parent_id: 1, type: 'department' },
  { code: 'HQ-IT', name: 'IT Department', name_km: 'ផ្នែកព័ត៌មានវិទ្យា (IT)', name_en: 'IT Department', parent_id: 1, type: 'department' },
  { code: 'HQ-OPS', name: 'Operations', name_km: 'ផ្នែកប្រតិបត្តិការ', name_en: 'Operations Department', parent_id: 1, type: 'department' },
  { code: 'HQ-LOG', name: 'Logistics Office', name_km: 'ការិយាល័យភស្តុភារ និងដឹកជញ្ជូន', name_en: 'Logistics Office', parent_id: 1, type: 'department' },
  { code: 'WH', name: 'Phnom Penh Warehouse', name_km: 'ឃ្លាំងកណ្តាលភ្នំពេញ', name_en: 'Phnom Penh Warehouse', parent_id: null, type: 'warehouse' },
  { code: 'WH-A', name: 'Warehouse Zone A (Stationery)', name_km: 'ឃ្លាំង A (សម្ភារៈការិយាល័យ)', name_en: 'Warehouse Zone A (Stationery)', parent_id: null, type: 'warehouse' },
  { code: 'WH-B', name: 'Warehouse Zone B (IT & Printer)', name_km: 'ឃ្លាំង B (IT និងព្រីន)', name_en: 'Warehouse Zone B (IT & Printer)', parent_id: null, type: 'warehouse' },
  { code: 'WH-C', name: 'Warehouse Zone C (Household)', name_km: 'ឃ្លាំង C (សម្ភារៈទូទៅ)', name_en: 'Warehouse Zone C (Household)', parent_id: null, type: 'warehouse' },
  { code: 'WH-D', name: 'Warehouse Zone D (Safety)', name_km: 'ឃ្លាំង D (សុវត្ថិភាព)', name_en: 'Warehouse Zone D (Safety)', parent_id: null, type: 'warehouse' },
  { code: 'WH-E', name: 'Warehouse Zone E (Electrical)', name_km: 'ឃ្លាំង E (អគ្គិសនី)', name_en: 'Warehouse Zone E (Electrical)', parent_id: null, type: 'warehouse' },
  { code: 'WH-F', name: 'Warehouse Zone F (Fleet Parts)', name_km: 'ឃ្លាំង F (គ្រឿងបន្លាស់រថយន្ត)', name_en: 'Warehouse Zone F (Fleet Parts)', parent_id: null, type: 'warehouse' },
  { code: 'BR01', name: 'Branch 01', name_km: 'សាខាទី ០១ (ព្រះសីហនុ)', name_en: 'Branch 01 (Sihanoukville)', parent_id: null, type: 'branch' },
  { code: 'BR02', name: 'Branch 02', name_km: 'សាខាទី ០២ (សៀមរាប)', name_en: 'Branch 02 (Siem Reap)', parent_id: null, type: 'branch' }
];

const DEFAULT_LEAVE_TYPES = [
  { code: 'AL', name: 'Annual Leave', name_km: 'ច្បាប់សម្រាកប្រចាំឆ្នាំ', name_en: 'Annual Leave', max_days: 18, is_paid: true },
  { code: 'SL', name: 'Sick Leave', name_km: 'ច្បាប់ឈឺ', name_en: 'Sick Leave', max_days: 7, is_paid: true },
  { code: 'ML', name: 'Maternity Leave', name_km: 'ច្បាប់មាតុភាព', name_en: 'Maternity Leave', max_days: 90, is_paid: true },
  { code: 'PL', name: 'Paternity Leave', name_km: 'ច្បាប់បិតុភាព', name_en: 'Paternity Leave', max_days: 10, is_paid: true },
  { code: 'EL', name: 'Bereavement Leave', name_km: 'ច្បាប់កាន់ទុក្ខ / បុណ្យសព', name_en: 'Bereavement Leave', max_days: 5, is_paid: true },
  { code: 'MRL', name: 'Marriage Leave', name_km: 'ច្បាប់រៀបអាពាហ៍ពិពាហ៍', name_en: 'Marriage Leave', max_days: 3, is_paid: true },
  { code: 'CL', name: 'Compensatory Leave', name_km: 'ច្បាប់សម្រាកជំនួសថ្ងៃបុណ្យ', name_en: 'Compensatory Leave', max_days: 15, is_paid: true },
  { code: 'STL', name: 'Study / Training Leave', name_km: 'ច្បាប់សិក្សា / បណ្តុះបណ្តាល', name_en: 'Study / Training Leave', max_days: 10, is_paid: true },
  { code: 'UL', name: 'Unpaid Leave', name_km: 'ច្បាប់អត់ប្រាក់ខែ', name_en: 'Unpaid Leave', max_days: 999, is_paid: false }
];

const DEFAULT_INSURANCES = [
  { code: 'NSSF', name: 'ប.ស.ស (NSSF)', name_km: 'ប.ស.ស (NSSF)', name_en: 'NSSF Social Security', rate_employee: 4, rate_employer: 4, base_max: 300000, currency: 'KHR', active: true },
  { code: 'HEALTH', name: 'ធានារ៉ាប់រងសុខភាព', name_km: 'ធានារ៉ាប់រងសុខភាព', name_en: 'Health Insurance', rate_employee: 1.5, rate_employer: 1.5, base_max: 999999999, currency: 'USD', active: true },
  { code: 'LIFE', name: 'ធានារ៉ាប់រងអាយុជីវិត', name_km: 'ធានារ៉ាប់រងអាយុជីវិត', name_en: 'Life Insurance', rate_employee: 0.5, rate_employer: 1, base_max: 999999999, currency: 'USD', active: true },
  { code: 'ACCIDENT', name: 'ធានារ៉ាប់រងគ្រោះថ្នាក់', name_km: 'ធានារ៉ាប់រងគ្រោះថ្នាក់ ២៤ម៉ោង', name_en: '24/7 Accident Insurance', rate_employee: 0, rate_employer: 1.2, base_max: 999999999, currency: 'USD', active: true },
  { code: 'WORK_INJURY', name: 'ធានារ៉ាប់រងហានិភ័យការងារ', name_km: 'ធានារ៉ាប់រងហានិភ័យការងារ', name_en: 'Work Injury Insurance', rate_employee: 0, rate_employer: 0.8, base_max: 300000, currency: 'KHR', active: true }
];

const DEFAULT_DEPT_TRANSLATIONS = {
  HR: { name_km: 'ផ្នែកធនធានមនុស្ស', name_en: 'Human Resources' },
  IT: { name_km: 'ផ្នែកព័ត៌មានវិទ្យា', name_en: 'Information Technology' },
  FIN: { name_km: 'ផ្នែកហិរញ្ញវត្ថុ និងគណនេយ្យ', name_en: 'Finance & Accounting' },
  ADM: { name_km: 'ផ្នែករដ្ឋបាល', name_en: 'Administration' },
  LOG: { name_km: 'ផ្នែកភស្តុភារ និងដឹកជញ្ជូន', name_en: 'Logistics' }
};

const DEFAULT_BRANCH_TRANSLATIONS = {
  HQ: { name_km: 'ការិយាល័យកណ្តាល - ភ្នំពេញ', name_en: 'Head Office - Phnom Penh' },
  SR: { name_km: 'សាខាសៀមរាប', name_en: 'Siem Reap Branch' }
};

const DEFAULT_GRADE_TRANSLATIONS = {
  G1: { name_km: 'កម្រិតដំបូង (Entry)', name_en: 'Entry Level' },
  G2: { name_km: 'បុគ្គលិកថ្មី (Junior)', name_en: 'Junior' },
  G3: { name_km: 'កម្រិតមធ្យម (Mid-Level)', name_en: 'Mid-Level' },
  G4: { code: 'G4', name_km: 'ជំនាញជាន់ខ្ពស់ (Senior)', name_en: 'Senior' },
  G5: { name_km: 'ប្រធានផ្នែក (Manager)', name_en: 'Manager' },
  G6: { name_km: 'នាយក (Director)', name_en: 'Director' }
};

const DEFAULT_POSITION_TRANSLATIONS = {
  CEO: { title_km: 'នាយកប្រតិបត្តិ (CEO)', title_en: 'Chief Executive Officer' },
  HRM: { title_km: 'ប្រធានផ្នែកធនធានមនុស្ស', title_en: 'HR Manager' },
  DEV: { title_km: 'អ្នកអភិវឌ្ឍន៍កម្មវិធី (Developer)', title_en: 'Software Developer' },
  ACC: { title_km: 'គណនេយ្យករ', title_en: 'Accountant' },
  ADMM: { title_km: 'ប្រធានផ្នែករដ្ឋបាល', title_en: 'Admin Manager' },
  LOGSP: { title_km: 'មន្ត្រីភស្តុភារ និងដឹកជញ្ជូន', title_en: 'Logistics Officer' }
};

const DEFAULT_INVENTORY_SEED = [
  { code: 'INV001', name_km: 'ក្រដាស A4', name_en: 'A4 Paper', category: 'Stationery', unit: 'Ream', quantity: 145, min_stock: 50, max_stock: 500, unit_price: 5.5, location_code: 'WH-A' },
  { code: 'INV002', name_km: 'ទឹកថ្នាំព្រីន HP 26A', name_en: 'Toner HP 26A', category: 'Printer', unit: 'Piece', quantity: 8, min_stock: 10, max_stock: 50, unit_price: 85, location_code: 'WH-B' },
  { code: 'INV003', name_km: 'ប៊ិចខៀវ', name_en: 'Blue Pen', category: 'Stationery', unit: 'Box', quantity: 50, min_stock: 10, max_stock: 100, unit_price: 3.5, location_code: 'WH-A' },
  { code: 'INV004', name_km: 'សៀវភៅកត់ត្រា', name_en: 'Notebook', category: 'Stationery', unit: 'Piece', quantity: 200, min_stock: 50, max_stock: 500, unit_price: 1.2, location_code: 'WH-A' },
  { code: 'INV005', name_km: 'ទឹកបរិសុទ្ធ', name_en: 'Drinking Water', category: 'Beverage', unit: 'Box', quantity: 30, min_stock: 20, max_stock: 100, unit_price: 4.0, location_code: 'WH-C' },
  { code: 'INV006', name_km: 'ក្រដាសជូតដៃ', name_en: 'Tissue Box', category: 'Household', unit: 'Box', quantity: 80, min_stock: 30, max_stock: 200, unit_price: 2.5, location_code: 'WH-C' },
  { code: 'INV007', name_km: 'សាប៊ូលាងដៃ', name_en: 'Hand Soap', category: 'Household', unit: 'Bottle', quantity: 45, min_stock: 15, max_stock: 100, unit_price: 3.0, location_code: 'WH-C' },
  { code: 'INV008', name_km: 'ម៉ាសអនាម័យ', name_en: 'Face Mask', category: 'Safety', unit: 'Box', quantity: 100, min_stock: 20, max_stock: 300, unit_price: 5.0, location_code: 'WH-D' },
  { code: 'INV009', name_km: 'ស្រោមដៃការពារ', name_en: 'Safety Gloves', category: 'Safety', unit: 'Pair', quantity: 150, min_stock: 50, max_stock: 500, unit_price: 1.5, location_code: 'WH-D' },
  { code: 'INV010', name_km: 'ខ្សែ USB', name_en: 'USB Cable', category: 'IT Equipment', unit: 'Piece', quantity: 25, min_stock: 10, max_stock: 100, unit_price: 6.0, location_code: 'WH-B' },
  { code: 'INV011', name_km: 'កាំបិតកាត់ក្រដាស', name_en: 'Paper Cutter Blade', category: 'Stationery', unit: 'Pack', quantity: 60, min_stock: 20, max_stock: 150, unit_price: 2.0, location_code: 'WH-A' },
  { code: 'INV012', name_km: 'ទឹកថ្នាំ Canon', name_en: 'Canon Ink Bottle', category: 'Printer', unit: 'Bottle', quantity: 15, min_stock: 5, max_stock: 50, unit_price: 12.0, location_code: 'WH-B' },
  { code: 'INV013', name_km: 'ជែលលាងដៃសម្លាប់មេរោគ', name_en: 'Hand Sanitizer', category: 'Safety', unit: 'Bottle', quantity: 40, min_stock: 15, max_stock: 100, unit_price: 4.5, location_code: 'WH-D' },
  { code: 'INV014', name_km: 'ស្កុតថ្លា', name_en: 'Clear Tape', category: 'Packaging', unit: 'Roll', quantity: 35, min_stock: 10, max_stock: 100, unit_price: 2.0, location_code: 'WH-A' },
  { code: 'INV015', name_km: 'ដង្កៀបក្រដាស', name_en: 'Paper Clips', category: 'Stationery', unit: 'Box', quantity: 90, min_stock: 30, max_stock: 200, unit_price: 1.0, location_code: 'WH-A' },
  { code: 'INV016', name_km: 'អំពូលភ្លើង LED', name_en: 'LED Bulb', category: 'Electrical', unit: 'Piece', quantity: 120, min_stock: 30, max_stock: 300, unit_price: 2.5, location_code: 'WH-E' },
  { code: 'INV017', name_km: 'ឌុយបញ្ចូលភ្លើង', name_en: 'Power Plug Socket', category: 'Electrical', unit: 'Piece', quantity: 45, min_stock: 15, max_stock: 100, unit_price: 3.0, location_code: 'WH-E' },
  { code: 'INV018', name_km: 'ខ្សែភ្លើង', name_en: 'Electric Wire', category: 'Electrical', unit: 'Roll', quantity: 10, min_stock: 5, max_stock: 30, unit_price: 25.0, location_code: 'WH-E' },
  { code: 'INV019', name_km: 'ប្រេងម៉ាស៊ីនរថយន្ត', name_en: 'Engine Oil', category: 'Fuel & Lubricants', unit: 'Bottle', quantity: 35, min_stock: 10, max_stock: 50, unit_price: 18.0, location_code: 'WH-F' },
  { code: 'INV020', name_km: 'សំបកកង់ឡាន', name_en: 'Truck Tire', category: 'Vehicle Parts', unit: 'Piece', quantity: 8, min_stock: 4, max_stock: 20, unit_price: 120.0, location_code: 'WH-F' },
  { code: 'INV021', name_km: 'ទឹកលាងកញ្ចក់រថយន្ត', name_en: 'Windshield Washer Fluid', category: 'Vehicle Parts', unit: 'Bottle', quantity: 20, min_stock: 5, max_stock: 50, unit_price: 4.0, location_code: 'WH-F' },
  { code: 'INV022', name_km: 'ស៊ីម៉ងត៍', name_en: 'Cement Bag', category: 'Construction', unit: 'Bag', quantity: 50, min_stock: 20, max_stock: 200, unit_price: 5.0, location_code: 'WH' },
  { code: 'INV023', name_km: 'ខ្សាច់សំណង់', name_en: 'Construction Sand', category: 'Construction', unit: 'm³', quantity: 15, min_stock: 5, max_stock: 50, unit_price: 15.0, location_code: 'WH' },
  { code: 'INV024', name_km: 'កាហ្វេកញ្ចប់', name_en: 'Instant Coffee', category: 'Beverage', unit: 'Pack', quantity: 40, min_stock: 10, max_stock: 100, unit_price: 6.0, location_code: 'WH-C' },
  { code: 'INV025', name_km: 'ស្ករស', name_en: 'Sugar', category: 'Beverage', unit: 'Kg', quantity: 25, min_stock: 10, max_stock: 50, unit_price: 1.5, location_code: 'WH-C' },
  { code: 'INV026', name_km: 'ទឹកឃ្មុំ', name_en: 'Honey', category: 'Beverage', unit: 'Bottle', quantity: 12, min_stock: 5, max_stock: 30, unit_price: 8.0, location_code: 'WH-C' },
  { code: 'INV027', name_km: 'ទឹកសម្អាតកម្រាលឥដ្ឋ', name_en: 'Floor Cleaner', category: 'Cleaning', unit: 'Bottle', quantity: 30, min_stock: 10, max_stock: 80, unit_price: 3.5, location_code: 'WH-D' },
  { code: 'INV028', name_km: 'អំបោស', name_en: 'Broom', category: 'Cleaning', unit: 'Piece', quantity: 15, min_stock: 5, max_stock: 30, unit_price: 2.0, location_code: 'WH-D' },
  { code: 'INV029', name_km: 'ធុងសំរាម', name_en: 'Trash Bin', category: 'Cleaning', unit: 'Piece', quantity: 20, min_stock: 5, max_stock: 50, unit_price: 4.0, location_code: 'WH-D' },
  { code: 'INV030', name_km: 'ក្តារចុចកុំព្យូទ័រ', name_en: 'USB Keyboard', category: 'IT Equipment', unit: 'Piece', quantity: 18, min_stock: 5, max_stock: 50, unit_price: 12.0, location_code: 'WH-B' },
  { code: 'INV031', name_km: 'ទ្រនាប់កណ្តុរកុំព្យូទ័រ', name_en: 'Mouse Pad', category: 'IT Equipment', unit: 'Piece', quantity: 22, min_stock: 10, max_stock: 60, unit_price: 3.0, location_code: 'WH-B' },
  { code: 'INV032', name_km: 'ថាសរឹង (Hard Drive)', name_en: 'External Hard Drive', category: 'IT Equipment', unit: 'Piece', quantity: 5, min_stock: 2, max_stock: 15, unit_price: 65.0, location_code: 'WH-B' },
  { code: 'INV033', name_km: 'ប្រអប់សង្គ្រោះបឋម', name_en: 'First Aid Kit', category: 'Medical & First Aid', unit: 'Box', quantity: 12, min_stock: 5, max_stock: 30, unit_price: 22.0, location_code: 'WH-D' },
  { code: 'INV034', name_km: 'ប្រអប់ក្រដាសកាតុងវេចខ្ចប់', name_en: 'Shipping Carton Box', category: 'Packaging', unit: 'Carton', quantity: 85, min_stock: 25, max_stock: 250, unit_price: 1.8, location_code: 'WH-A' },
  { code: 'INV035', name_km: 'សោរមួលខ្ចៅជាង (Wrench Set)', name_en: 'Mechanic Wrench Set', category: 'Tools & Hardware', unit: 'Set', quantity: 6, min_stock: 3, max_stock: 20, unit_price: 45.0, location_code: 'WH-F' },
  { code: 'INV036', name_km: 'អាវកាក់សុវត្ថិភាពបុគ្គលិកឃ្លាំង', name_en: 'Reflective Safety Vest', category: 'Safety', unit: 'Piece', quantity: 42, min_stock: 15, max_stock: 120, unit_price: 4.5, location_code: 'WH-D' }
];

const DEFAULT_NOTIFICATION_RULES = {
  contractExpiryDays: 30,
  warrantyExpiryDays: 30,
  idExpiryDays: 45,
  licenseExpiryDays: 45,
  budgetWarningPct: 80,
  lowStockAlert: true,
  pendingApprovalAlert: true,
  maintenanceAlert: true,
  readIds: [],
  dismissedIds: []
};

const DB = {
  settings: {
    companyLogo: null,
    companyName: 'ក្រុមហ៊ុន សុកន ត្រេនស្ព័ត ឯ.ក',
    companyNameEn: 'SOKAN TRANSPORT PTE., LTD.',
    twoFactorEnabled: true,
    twoFactorEmail: 'sokritmao@gmail.com',
    emailjsPublicKey: EMAILJS_PUBLIC_KEY,
    emailjsServiceId: EMAILJS_SERVICE_ID,
    emailjsTemplateId: EMAILJS_TEMPLATE_ID,
    cloudinaryCloudName: CLOUDINARY_CLOUD_NAME,
    cloudinaryUploadPreset: CLOUDINARY_UPLOAD_PRESET
  },
  users: [], companies: [], branches: [], departments: [], divisions: [], teams: [],
  positions: [], jobGrades: [], employees: [], attendance: [], leaves: [], leaveTypes: [], payrolls: [],
  documents: [], contracts: [], suppliers: [], purchaseOrders: [], auditLogs: [],
  insurances: [],
  assets: [],
  assetCategories: [],
  assetConditions: DEFAULT_ASSET_CONDITIONS.map(x => ({ ...x })),
  assetStatuses: DEFAULT_ASSET_STATUSES.map(x => ({ ...x })),
  assetLocations: [],
  assetIssues: [],
  assetTransfers: [],
  assetReturns: [],
  assetLost: [],
  assetDamages: [],
  assetMaintenance: [],
  assetDisposals: [],
  assetStockCounts: [],
  assetHistory: [],
  inventory: [],
  inventoryMovements: [],
  vehicles: [],
  budgets: [],
  expenses: [],
  employeeDeductions: [],
  notificationRules: { ...DEFAULT_NOTIFICATION_RULES, readIds: [], dismissedIds: [] },
  nextId: {
    company: 1, branch: 1, dept: 1, div: 1, team: 1, pos: 1, grade: 1, emp: 1, att: 1, leave: 1,
    leaveType: 10, pay: 1, doc: 1, contract: 1, sup: 1, po: 1, audit: 1, ins: 1,
    asset: 1, assetCategory: 1, assetLocation: 1, issue: 1, transfer: 1, return: 1,
    lost: 1, damage: 1, maintenance: 1, disposal: 1, stockCount: 1, inv: 1, invMovement: 1, vehicle: 1,
    budget: 1, expense: 1, deduction: 1
  }
};
let currentUser = null;
let charts = {};

function syncMasterCatalogs() {
  if (!Array.isArray(DB.assetConditions) || !DB.assetConditions.length) {
    DB.assetConditions = DEFAULT_ASSET_CONDITIONS.map(x => ({ ...x }));
  } else {
    DEFAULT_ASSET_CONDITIONS.forEach(def => {
      const existing = DB.assetConditions.find(x => x.code === def.code);
      if (existing) {
        existing.name_km = existing.name_km || def.name_km;
        existing.name_en = existing.name_en || def.name_en;
        existing.color = existing.color || def.color;
      } else {
        DB.assetConditions.push({ ...def });
      }
    });
  }

  if (!Array.isArray(DB.assetStatuses) || !DB.assetStatuses.length) {
    DB.assetStatuses = DEFAULT_ASSET_STATUSES.map(x => ({ ...x }));
  } else {
    DEFAULT_ASSET_STATUSES.forEach(def => {
      const existing = DB.assetStatuses.find(x => x.code === def.code);
      if (existing) {
        existing.name_km = existing.name_km || def.name_km;
        existing.name_en = existing.name_en || def.name_en;
        existing.color = existing.color || def.color;
      } else {
        DB.assetStatuses.push({ ...def });
      }
    });
  }

  if (!Array.isArray(DB.assetCategories)) DB.assetCategories = [];
  DEFAULT_ASSET_CATEGORIES.forEach(def => {
    const existing = DB.assetCategories.find(x => x.code === def.code);
    if (existing) {
      existing.name_km = existing.name_km || def.name_km;
      existing.name_en = existing.name_en || def.name_en;
      existing.icon = existing.icon || def.icon;
      existing.group = existing.group || def.group;
    } else {
      DB.assetCategories.push({ id: DB.nextId.assetCategory++, ...def });
    }
  });

  if (!Array.isArray(DB.assetLocations)) DB.assetLocations = [];
  DEFAULT_ASSET_LOCATIONS.forEach(def => {
    const existing = DB.assetLocations.find(x => x.code === def.code);
    if (existing) {
      existing.name_km = existing.name_km || def.name_km;
      existing.name_en = existing.name_en || def.name_en;
      existing.type = existing.type || def.type;
    } else {
      DB.assetLocations.push({ id: DB.nextId.assetLocation++, ...def });
    }
  });

  if (!Array.isArray(DB.leaveTypes)) DB.leaveTypes = [];
  let maxLtId = DB.leaveTypes.reduce((m, x) => Math.max(m, Number(x.id) || 0), 0);
  DEFAULT_LEAVE_TYPES.forEach(def => {
    const existing = DB.leaveTypes.find(x => x.code === def.code);
    if (existing) {
      existing.name_km = existing.name_km || def.name_km;
      existing.name_en = existing.name_en || def.name_en;
    } else {
      maxLtId += 1;
      DB.leaveTypes.push({ id: maxLtId, ...def });
    }
  });
  DB.nextId.leaveType = Math.max(DB.nextId.leaveType || 1, maxLtId + 1);

  if (!Array.isArray(DB.insurances)) DB.insurances = [];
  DEFAULT_INSURANCES.forEach(def => {
    const existing = DB.insurances.find(x => x.code === def.code);
    if (existing) {
      existing.name_km = existing.name_km || def.name_km;
      existing.name_en = existing.name_en || def.name_en;
    } else {
      DB.insurances.push({ id: DB.nextId.ins++, ...def });
    }
  });

  (DB.departments || []).forEach(d => {
    const tr = DEFAULT_DEPT_TRANSLATIONS[d.code];
    if (tr) {
      d.name_km = d.name_km || tr.name_km;
      d.name_en = d.name_en || tr.name_en;
    }
  });

  (DB.branches || []).forEach(b => {
    const tr = DEFAULT_BRANCH_TRANSLATIONS[b.code];
    if (tr) {
      b.name_km = b.name_km || tr.name_km;
      b.name_en = b.name_en || tr.name_en;
    }
  });

  (DB.jobGrades || []).forEach(g => {
    const tr = DEFAULT_GRADE_TRANSLATIONS[g.code];
    if (tr) {
      g.name_km = g.name_km || tr.name_km;
      g.name_en = g.name_en || tr.name_en;
    }
  });

  (DB.positions || []).forEach(p => {
    const tr = DEFAULT_POSITION_TRANSLATIONS[p.code];
    if (tr) {
      p.title_km = p.title_km || tr.title_km;
      p.title_en = p.title_en || tr.title_en;
    }
  });

  // Deduplicate inventory by code if duplicate seed codes existed previously & attach bilingual names
  if (Array.isArray(DB.inventory)) {
    const seenCodes = new Set();
    const cleanedInv = [];
    DB.inventory.forEach(item => {
      const code = item.code;
      if (code && seenCodes.has(code)) return;
      if (code) seenCodes.add(code);
      const seed = DEFAULT_INVENTORY_SEED.find(s => s.code === code);
      if (seed) {
        item.name_km = item.name_km || seed.name_km;
        item.name_en = item.name_en || seed.name_en;
        item.max_stock = item.max_stock || seed.max_stock;
        item.reorder_level = item.reorder_level || item.min_stock || seed.min_stock;
        if (!item.location_name && item.location) item.location_name = item.location;
      }
      cleanedInv.push(item);
    });
    DB.inventory = cleanedInv;
  }

  // Fix legacy sample asset category code 'IT-PHN' -> 'CM-PHN'
  (DB.assets || []).forEach(a => {
    if (a.item_code === 'IT-PHN') {
      const cat = DB.assetCategories.find(c => c.code === 'CM-PHN');
      if (cat) {
        a.item_code = 'CM-PHN';
        a.category_id = cat.id;
        a.category_name = cat.name;
        a.category_group = cat.group;
      }
    }
  });

  // Normalize legacy Khmer vehicle status strings to canonical bilingual codes
  (DB.vehicles || []).forEach(v => {
    v.status = normalizeVehicleStatus(v.status);
  });

  if (!Array.isArray(DB.budgets)) DB.budgets = [];
  if (!Array.isArray(DB.expenses)) DB.expenses = [];
  DB.notificationRules = {
    ...DEFAULT_NOTIFICATION_RULES,
    ...(DB.notificationRules || {}),
    readIds: Array.isArray(DB.notificationRules?.readIds) ? DB.notificationRules.readIds : [],
    dismissedIds: Array.isArray(DB.notificationRules?.dismissedIds) ? DB.notificationRules.dismissedIds : []
  };
  if (!DB.nextId.budget) DB.nextId.budget = DB.budgets.reduce((m, x) => Math.max(m, Number(x.id) || 0), 0) + 1;
  if (!DB.nextId.expense) DB.nextId.expense = DB.expenses.reduce((m, x) => Math.max(m, Number(x.id) || 0), 0) + 1;
}

// =====================================================
// SECURITY - Password Hashing
// =====================================================
function hashPassword(password) {
  try { 
    if (typeof bcrypt !== 'undefined') return bcrypt.hashSync(password, 10); 
  } catch(e) {}
  let hash = 0;
  for (let i = 0; i < password.length; i++) {
    hash = ((hash << 5) - hash) + password.charCodeAt(i);
    hash = hash & hash;
  }
  return 'simple$' + Math.abs(hash).toString(36) + '$' + password.length;
}

function verifyPassword(password, hash) {
  if (!hash) return false;
  try { 
    if (hash.startsWith('simple$')) return hashPassword(password) === hash;
    if (typeof bcrypt !== 'undefined') return bcrypt.compareSync(password, hash);
  } catch(e) {}
  return false;
}

// =====================================================
// SECURITY - XSS Prevention
// =====================================================
function escapeHtml(str) {
  if (str === null || str === undefined) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}
 
// =====================================================
// TOAST NOTIFICATION
// =====================================================
function toast(message, type) {
  type = type || 'success';
  
  var oldToasts = document.querySelectorAll('.toast');
  for (var i = 0; i < oldToasts.length; i++) {
    oldToasts[i].remove();
  }
  
  var colors = {
    success: 'linear-gradient(135deg, #16a34a, #15803d)',
    error:   'linear-gradient(135deg, #dc2626, #b91c1c)',
    warning: 'linear-gradient(135deg, #f59e0b, #d97706)',
    info:    'linear-gradient(135deg, #3b82f6, #1d4ed8)'
  };
  
  var icons = {
    success: '✅',
    error:   '❌',
    warning: '⚠️',
    info:    'ℹ️'
  };
  
  var el = document.createElement('div');
  el.className = 'toast';
  el.style.background = colors[type] || colors.success;
  el.innerHTML = '<span style="margin-right:8px;">' + (icons[type] || '✅') + '</span>' + escapeHtml(message);
  
  document.body.appendChild(el);
  
  setTimeout(function() {
    el.style.transition = 'opacity 0.3s, transform 0.3s';
    el.style.opacity = '0';
    el.style.transform = 'translateX(400px)';
    setTimeout(function() { el.remove(); }, 300);
  }, 3000);
}

// =====================================================
// PERFORMANCE - Debounce
// =====================================================
function debounce(fn, wait = 250) {
  let timeout;
  return function(...args) {
    clearTimeout(timeout);
    timeout = setTimeout(() => fn.apply(this, args), wait);
  };
}

// =====================================================
// INIT DATABASE
// =====================================================
function initDB() {
  if (typeof fbDB !== 'undefined') {
    fbDB.ref('hr_data').on('value', (snapshot) => {
      const data = snapshot.val();
      if (data && data.users && data.users.length > 0) {
        const currentSession = sessionStorage.getItem(SESSION_KEY);
        const defaultNextId = { ...DB.nextId };
        Object.assign(DB, data);
        DB.nextId = { ...defaultNextId, ...(data.nextId || {}) };
        ['users','companies','branches','departments','divisions','teams','positions','jobGrades','employees','attendance','leaves','leaveTypes','payrolls','documents','contracts','suppliers','purchaseOrders','auditLogs','insurances','assets','assetCategories','assetLocations','assetIssues','assetTransfers','assetReturns','assetLost','assetDamages','assetMaintenance','assetDisposals','assetStockCounts','assetHistory','inventory','inventoryMovements','vehicles','budgets','expenses','employeeDeductions'].forEach(k => { if (!Array.isArray(DB[k])) DB[k] = []; });
        DB.notificationRules = { ...DEFAULT_NOTIFICATION_RULES, ...(DB.notificationRules || {}), readIds: Array.isArray(DB.notificationRules?.readIds) ? DB.notificationRules.readIds : [], dismissedIds: Array.isArray(DB.notificationRules?.dismissedIds) ? DB.notificationRules.dismissedIds : [] };
        syncMasterCatalogs();
        applyCompanyLogo();
        console.log('🔄 ទិន្នន័យត្រូវបាន Update ពី Firebase');
        
        if (currentSession && !currentUser) {
          try {
            currentUser = JSON.parse(currentSession);
          } catch(e) {}
        }

        if (typeof currentUser !== 'undefined' && currentUser) {
          setTimeout(() => {
            if (typeof updateBadges === 'function') updateBadges();
            const currentPage = document.querySelector('.sidebar-link.active')?.getAttribute('data-page');
            if (currentPage && typeof showPage === 'function') showPage(currentPage);
          }, 200);
        }
      } else {
        createInitialData();
        saveDB();
      }
    }, (error) => {
      console.error('❌ Firebase error:', error);
      loadFromLocalStorage();
    });
  } else {
    loadFromLocalStorage();
  }
}

function loadFromLocalStorage() {
  const saved = localStorage.getItem(STORAGE_KEY);
  if (saved) {
    try { 
      Object.assign(DB, JSON.parse(saved)); 
      syncMasterCatalogs();
      applyCompanyLogo(); 
      return; 
    } catch(e) {}
  }
  createInitialData();
  saveDB();
}

function createInitialData() {
  DB.users = [
    { id: 1, username: 'krit', password: hashPassword('admin123'), name: 'Krit', role: 'super_admin', email: 'krit@company.com' },
    { id: 2, username: 'hr', password: hashPassword('hr123'), name: 'Sok Dara', role: 'hr_manager', email: 'hr@company.com' },
    { id: 3, username: 'staff', password: hashPassword('staff123'), name: 'Chan Vuthy', role: 'staff', email: 'staff@company.com' },
    { id: 4, username: 'accountant', password: hashPassword('acc123'), name: 'Kim Sreyneang', role: 'accountant', email: 'acc@company.com' },
    { id: 5, username: 'leader', password: hashPassword('leader123'), name: 'Thol Chanthuo', role: 'leader', email: 'leader@company.com' }
  ];

  DB.companies = [{
    id: DB.nextId.company++, code: 'HRC', name: 'ក្រុមហ៊ុន សុកន ត្រេនស្ព័ត ឯ.ក', name_km: 'ក្រុមហ៊ុន សុកន ត្រេនស្ព័ត ឯ.ក', nameEn: 'SOKAN TRANSPORT PTE., LTD.', name_en: 'SOKAN TRANSPORT PTE., LTD.',
    tax_id: 'K001-901234567', reg_no: 'Co.1234-2020', phone: '+855 23 999 888',
    email: 'info@sokantransport.com', website: 'www.sokantransport.com',
    address: '៥០ ផ្លូវលំ ភូមិត្រពាំងថ្លឹង សង្កាត់ចោមចៅ ខណ្ឌពោធិ៍សែនជ័យ រាជធានីភ្នំពេញ', established: '2015-01-15', status: 'active'
  }];

  DB.branches = [
    { id: DB.nextId.branch++, company_id: 1, code: 'HQ', name: 'Head Office - Phnom Penh', name_km: 'ការិយាល័យកណ្តាល - ភ្នំពេញ', name_en: 'Head Office - Phnom Penh', address: 'Phnom Penh', phone: '+855 23 999 888', manager_id: 1, status: 'active' },
    { id: DB.nextId.branch++, company_id: 1, code: 'SR', name: 'Siem Reap Branch', name_km: 'សាខាសៀមរាប', name_en: 'Siem Reap Branch', address: 'Siem Reap', phone: '+855 63 999 888', manager_id: null, status: 'active' }
  ];

  DB.departments = [
    { id: DB.nextId.dept++, company_id: 1, branch_id: 1, code: 'HR', name: 'Human Resources', name_km: 'ផ្នែកធនធានមនុស្ស', name_en: 'Human Resources', manager_id: 2, cost_center: 'CC-HR-001', status: 'active' },
    { id: DB.nextId.dept++, company_id: 1, branch_id: 1, code: 'IT', name: 'Information Technology', name_km: 'ផ្នែកព័ត៌មានវិទ្យា', name_en: 'Information Technology', manager_id: null, cost_center: 'CC-IT-001', status: 'active' },
    { id: DB.nextId.dept++, company_id: 1, branch_id: 1, code: 'FIN', name: 'Finance & Accounting', name_km: 'ផ្នែកហិរញ្ញវត្ថុ និងគណនេយ្យ', name_en: 'Finance & Accounting', manager_id: null, cost_center: 'CC-FIN-001', status: 'active' },
    { id: DB.nextId.dept++, company_id: 1, branch_id: 1, code: 'ADM', name: 'Administration', name_km: 'ផ្នែករដ្ឋបាល', name_en: 'Administration', manager_id: null, cost_center: 'CC-ADM-001', status: 'active' },
    { id: DB.nextId.dept++, company_id: 1, branch_id: 1, code: 'LOG', name: 'Logistics', name_km: 'ផ្នែកភស្តុភារ និងដឹកជញ្ជូន', name_en: 'Logistics', manager_id: null, cost_center: 'CC-LOG-001', status: 'active' }
  ];

  DB.divisions = [
    { id: DB.nextId.div++, department_id: 1, code: 'HR-REC', name: 'Recruitment', name_km: 'ផ្នែកជ្រើសរើសបុគ្គលិក', name_en: 'Recruitment' },
    { id: DB.nextId.div++, department_id: 2, code: 'IT-DEV', name: 'Development', name_km: 'ផ្នែកអភិវឌ្ឍន៍កម្មវិធី', name_en: 'Development' }
  ];

  DB.teams = [
    { id: DB.nextId.team++, division_id: 1, code: 'TEAM-REC1', name: 'Recruitment Team A', name_km: 'ក្រុមជ្រើសរើសបុគ្គលិក A', name_en: 'Recruitment Team A' }
  ];

  DB.jobGrades = [
    { id: DB.nextId.grade++, code: 'G1', name: 'Entry Level', name_km: 'កម្រិតដំបូង (Entry)', name_en: 'Entry Level', level: 1, min_salary: 250, max_salary: 500 },
    { id: DB.nextId.grade++, code: 'G2', name: 'Junior', name_km: 'បុគ្គលិកថ្មី (Junior)', name_en: 'Junior', level: 2, min_salary: 400, max_salary: 800 },
    { id: DB.nextId.grade++, code: 'G3', name: 'Mid-Level', name_km: 'កម្រិតមធ្យម (Mid-Level)', name_en: 'Mid-Level', level: 3, min_salary: 700, max_salary: 1500 },
    { id: DB.nextId.grade++, code: 'G4', name: 'Senior', name_km: 'ជំនាញជាន់ខ្ពស់ (Senior)', name_en: 'Senior', level: 4, min_salary: 1200, max_salary: 2500 },
    { id: DB.nextId.grade++, code: 'G5', name: 'Manager', name_km: 'ប្រធានផ្នែក (Manager)', name_en: 'Manager', level: 5, min_salary: 2000, max_salary: 4000 },
    { id: DB.nextId.grade++, code: 'G6', name: 'Director', name_km: 'នាយក (Director)', name_en: 'Director', level: 6, min_salary: 3500, max_salary: 8000 }
  ];

  DB.positions = [
    { id: DB.nextId.pos++, code: 'CEO', title: 'Chief Executive Officer', title_km: 'នាយកប្រតិបត្តិ (CEO)', title_en: 'Chief Executive Officer', department_id: null, grade_id: 6, level: 6 },
    { id: DB.nextId.pos++, code: 'HRM', title: 'HR Manager', title_km: 'ប្រធានផ្នែកធនធានមនុស្ស', title_en: 'HR Manager', department_id: 1, grade_id: 5, level: 5 },
    { id: DB.nextId.pos++, code: 'DEV', title: 'Software Developer', title_km: 'អ្នកអភិវឌ្ឍន៍កម្មវិធី', title_en: 'Software Developer', department_id: 2, grade_id: 4, level: 4 },
    { id: DB.nextId.pos++, code: 'ACC', title: 'Accountant', title_km: 'គណនេយ្យករ', title_en: 'Accountant', department_id: 3, grade_id: 3, level: 3 },
    { id: DB.nextId.pos++, code: 'ADMM', title: 'Admin Manager', title_km: 'ប្រធានផ្នែករដ្ឋបាល', title_en: 'Admin Manager', department_id: 4, grade_id: 5, level: 5 },
    { id: DB.nextId.pos++, code: 'LOGSP', title: 'Logistics Officer', title_km: 'មន្ត្រីភស្តុភារ និងដឹកជញ្ជូន', title_en: 'Logistics Officer', department_id: 5, grade_id: 3, level: 3 }
  ];

  const sampleEmps = [
    { fn: 'Krit', ln: 'Admin', gender: 'M', nid: '010111111', phone: '012 111 111', email: 'krit@company.com', dept: null, pos: 1, grade: 6, salary: 5000, hire: '2015-01-15', manager: null, empId: 'HR-001' },
    { fn: 'Sok', ln: 'Dara', gender: 'M', nid: '010234567', phone: '012 345 678', email: 'sok.dara@company.com', dept: 1, pos: 2, grade: 5, salary: 1800, hire: '2020-01-15', manager: 1, empId: 'HR-002' },
    { fn: 'Chan', ln: 'Vuthy', gender: 'M', nid: '010345678', phone: '011 234 567', email: 'chan.vuthy@company.com', dept: 2, pos: 3, grade: 4, salary: 1200, hire: '2022-03-01', manager: 1, empId: 'IT-001' },
    { fn: 'Kim', ln: 'Sreyneang', gender: 'F', nid: '010456789', phone: '010 456 789', email: 'kim.sreyneang@company.com', dept: 3, pos: 4, grade: 3, salary: 950, hire: '2023-06-10', manager: 2, empId: 'FIN-001' },
    { fn: 'Ly', ln: 'Sophea', gender: 'F', nid: '010567890', phone: '017 567 890', email: 'ly.sophea@company.com', dept: 4, pos: 5, grade: 5, salary: 1400, hire: '2021-08-05', manager: 1, empId: 'ADM-001' }
  ];

  sampleEmps.forEach((e) => {
    const id = DB.nextId.emp++;
    DB.employees.push({
      id, code: 'EMP' + String(id).padStart(4, '0'),
      employee_id: e.empId,
      first_name: e.fn, last_name: e.ln, full_name: e.fn + ' ' + e.ln,
      gender: e.gender, date_of_birth: '1990-01-01',
      national_id: e.nid, national_id_status: 'valid', national_id_expiry: '2030-01-01',
      phone: e.phone, phone2: '', email: e.email, personal_email: e.email,
      current_address: 'Phnom Penh', permanent_address: 'Phnom Penh',
      marital_status: 'single', children_son: 0, children_daughter: 0,
      emergency_name: 'Family', emergency_relationship: 'Spouse', emergency_phone: e.phone,
      department_id: e.dept, position_id: e.pos, grade_id: e.grade,
      branch_id: 1, manager_id: e.manager,
      hire_date: e.hire, employment_type: 'full_time', status: 'active',
      base_salary: e.salary, salary_currency: 'USD',
      bank_account: '', bank_name: '',
      education: [], skills: ['Communication'], employment_history: [],
      documents: [], photo: null, insurances: [],
      created_at: new Date().toISOString()
    });
  });

  const today = new Date();
  DB.employees.forEach(emp => {
    for (let d = 13; d >= 0; d--) {
      const date = new Date(today); date.setDate(date.getDate() - d);
      if (date.getDay() === 0 || date.getDay() === 6) continue;
      const r = Math.random();
      const late = r < 0.15 ? Math.floor(Math.random() * 30) + 5 : 0;
      const status = r < 0.05 ? 'absent' : (late > 0 ? 'late' : 'present');
      DB.attendance.push({
        id: DB.nextId.att++, employee_id: emp.id,
        work_date: date.toISOString().split('T')[0],
        check_in: status !== 'absent' ? `08:${String(late > 0 ? 30 + late : Math.floor(Math.random() * 20)).padStart(2, '0')}` : null,
        check_out: status !== 'absent' ? `17:${String(Math.floor(Math.random() * 30)).padStart(2, '0')}` : null,
        status, late_minutes: late, overtime_minutes: 0
      });
    }
  });

  DB.leaveTypes = DEFAULT_LEAVE_TYPES.map((lt, idx) => ({ id: idx + 1, ...lt }));
  DB.nextId.leaveType = DB.leaveTypes.length + 1;

  DB.leaves = [
    { id: DB.nextId.leave++, code: 'LV0001', employee_id: 3, leave_type_id: 1, start_date: '2025-01-20', end_date: '2025-01-22', total_days: 3, reason: 'Family', status: 'pending', created_at: '2025-01-15' }
  ];

  DB.insurances = DEFAULT_INSURANCES.map(ins => ({ id: DB.nextId.ins++, ...ins }));

  DB.documents = [];
  DB.assets = [];
  DB.contracts = [];

  DB.assetCategories = DEFAULT_ASSET_CATEGORIES.map(c => ({ id: DB.nextId.assetCategory++, ...c }));
  DB.assetLocations = DEFAULT_ASSET_LOCATIONS.map(l => ({ id: DB.nextId.assetLocation++, ...l }));

  DB.suppliers = [
    { id: DB.nextId.sup++, code: 'SUP001', name: 'ក្រុមហ៊ុន អាយធី សូលូសិន ឯ.ក', name_km: 'ក្រុមហ៊ុន អាយធី សូលូសិន ឯ.ក', name_en: 'IT Solution Cambodia Co., Ltd', category: 'IT & Office', contact_person: 'Sokha Meas', phone: '012 888 101', email: 'sales@itsolution.com.kh', payment_terms: 'net30', address: 'Phnom Penh', status: 'active' },
    { id: DB.nextId.sup++, code: 'SUP002', name: 'ក្រុមហ៊ុន សុវត្ថិភាព ប្រូ ផ្គត់ផ្គង់', name_km: 'ក្រុមហ៊ុន សុវត្ថិភាព ប្រូ ផ្គត់ផ្គង់', name_en: 'SafetyPro Supply Co., Ltd', category: 'Safety Equipment', contact_person: 'Vanna Chea', phone: '017 777 202', email: 'order@safetypro.com.kh', payment_terms: 'net15', address: 'Phnom Penh', status: 'active' },
    { id: DB.nextId.sup++, code: 'SUP003', name: 'មជ្ឈមណ្ឌលគ្រឿងបន្លាស់ ភ្នំពេញ', name_km: 'មជ្ឈមណ្ឌលគ្រឿងបន្លាស់ ភ្នំពេញ', name_en: 'Phnom Penh Auto Parts Center', category: 'Vehicle & Parts', contact_person: 'Bora Lim', phone: '010 555 303', email: 'parts@ppauto.com.kh', payment_terms: 'cod', address: 'Chom Chao, Phnom Penh', status: 'active' },
    { id: DB.nextId.sup++, code: 'SUP004', name: 'ក្រុមហ៊ុន ស្ថានីយ៍ប្រេងឥន្ធនៈ សហការ', name_km: 'ក្រុមហ៊ុន ស្ថានីយ៍ប្រេងឥន្ធនៈ សហការ', name_en: 'United Fuel & Lubricants Ltd', category: 'Fuel & Lubricants', contact_person: 'Dara Keo', phone: '015 444 404', email: 'fleet@unitedfuel.com.kh', payment_terms: 'net30', address: 'National Road 4, Phnom Penh', status: 'active' }
  ];
  DB.purchaseOrders = [];

  DB.inventory = DEFAULT_INVENTORY_SEED.map(item => {
    const locObj = DB.assetLocations.find(l => l.code === item.location_code);
    return {
      id: DB.nextId.inv++,
      code: item.code,
      name: item.name_km,
      name_km: item.name_km,
      name_en: item.name_en,
      category: item.category,
      unit: item.unit,
      quantity: item.quantity,
      min_stock: item.min_stock,
      max_stock: item.max_stock,
      reorder_level: item.min_stock,
      unit_price: item.unit_price,
      location_id: locObj?.id || null,
      location_name: locObj ? locObj.code : item.location_code,
      supplier_id: null,
      status: item.quantity <= 0 ? 'out' : (item.quantity <= item.min_stock ? 'low' : 'normal'),
      created_at: new Date().toISOString()
    };
  });

  const sampleAssets = [
    { code: 'IT-LAP', name: 'Laptop Dell', brand: 'Dell', model: 'Latitude 5440', sn: 'ABC123456', price: 850, status: 'in_use', condition: 'good', location: 'HQ-FIN', holder: 2 },
    { code: 'IT-LAP', name: 'Laptop HP', brand: 'HP', model: 'ProBook 450', sn: 'HP789456', price: 750, status: 'in_stock', condition: 'new', location: 'WH', holder: null },
    { code: 'IT-MON', name: 'Monitor Samsung', brand: 'Samsung', model: 'S24R350', sn: 'SM123456', price: 180, status: 'in_use', condition: 'good', location: 'HQ-IT', holder: 3 },
    { code: 'IT-PRN', name: 'Printer HP', brand: 'HP', model: 'LaserJet M404', sn: 'PRN123456', price: 350, status: 'in_use', condition: 'good', location: 'HQ-HR', holder: 2 },
    { code: 'CM-PHN', name: 'iPhone 14', brand: 'Apple', model: 'iPhone 14', sn: 'IPH123456', price: 999, status: 'in_use', condition: 'good', location: 'HQ', holder: 1 },
    { code: 'SF-SHO', name: 'Safety Shoes', brand: 'SafetyPro', model: 'SP-2024', sn: '', price: 45, status: 'in_stock', condition: 'new', location: 'WH', holder: null },
    { code: 'SF-HLM', name: 'Safety Helmet', brand: 'SafeHead', model: 'SH-001', sn: '', price: 25, status: 'in_stock', condition: 'new', location: 'WH', holder: null }
  ];

  sampleAssets.forEach((a) => {
    const id = DB.nextId.asset++;
    const cat = DB.assetCategories.find(c => c.code === a.code);
    const locObj = DB.assetLocations.find(l => l.code === a.location);
    DB.assets.push({
      id: id,
      asset_id: 'AST-' + String(id).padStart(5, '0'),
      item_code: a.code,
      item_name: a.name,
      category_id: cat?.id || null,
      category_name: cat?.name || '',
      category_group: cat?.group || '',
      brand: a.brand,
      model: a.model,
      serial_number: a.sn,
      purchase_date: '2024-01-15',
      purchase_price: a.price,
      supplier_id: null,
      supplier_name: 'ABC Co., Ltd',
      warranty_expiry: '2026-01-15',
      condition: a.condition,
      status: a.status,
      location_id: locObj?.id || null,
      location_name: locObj ? locObj.name : a.location,
      current_holder_id: a.holder,
      current_holder_name: a.holder ? DB.employees.find(e => e.id === a.holder)?.full_name : null,
      remark: '',
      created_at: new Date().toISOString()
    });

    DB.assetHistory.push({
      id: DB.assetHistory.length + 1,
      asset_id: id,
      action: 'created',
      description: 'Asset created',
      user_id: 1,
      created_at: new Date().toISOString()
    });
  });

  const curYm = new Date().toISOString().slice(0, 7);
  const curYr = String(new Date().getFullYear());
  DB.budgets = [
    { id: DB.nextId.budget++, code: 'BDG-001', title: 'ថវិកាប្រាក់បៀវត្សរ៍ប្រចាំខែ', category: 'payroll', department_id: null, period_type: 'monthly', period_value: curYm, allocated_amount: 15000, alert_threshold: 80, status: 'active', notes: 'ប្រាក់ខែគោល ប.ស.ស និងពន្ធលើប្រាក់បៀវត្សរ៍', created_at: new Date().toISOString() },
    { id: DB.nextId.budget++, code: 'BDG-002', title: 'ថវិកាទិញសម្ភារៈ និងបច្ចេកវិទ្យា', category: 'assets', department_id: null, period_type: 'yearly', period_value: curYr, allocated_amount: 12000, alert_threshold: 80, status: 'active', notes: 'ទិញកុំព្យូទ័រ ឧបករណ៍ការិយាល័យ និងសម្ភារៈសុវត្ថិភាព', created_at: new Date().toISOString() },
    { id: DB.nextId.budget++, code: 'BDG-003', title: 'ថវិកាថែទាំ និងជួសជុលរថយន្ត', category: 'fleet', department_id: null, period_type: 'monthly', period_value: curYm, allocated_amount: 3500, alert_threshold: 80, status: 'active', notes: 'ជួសជុលរថយន្ត ប្រេងម៉ាស៊ីន និងគ្រឿងបន្លាស់', created_at: new Date().toISOString() },
    { id: DB.nextId.budget++, code: 'BDG-004', title: 'ថវិកាស្តុកទំនិញ និងការបញ្ជាទិញ (PO)', category: 'inventory', department_id: null, period_type: 'monthly', period_value: curYm, allocated_amount: 2500, alert_threshold: 80, status: 'active', notes: 'ការបញ្ជាទិញសម្ភារៈប្រើប្រាស់ប្រចាំខែ', created_at: new Date().toISOString() }
  ];
  DB.expenses = [
    { id: DB.nextId.expense++, code: 'EXP-0001', budget_id: 3, category: 'fleet', department_id: 5, title: 'ប្តូរប្រេងម៉ាស៊ីន និងត្រួតពិនិត្យហ្វ្រាំងរថយន្តដឹកទំនិញ', amount: 420, expense_date: new Date().toISOString().split('T')[0], vendor: 'Phnom Penh Auto Parts Center', reference: 'INV-2026-01', status: 'approved', notes: 'ថែទាំតាមកាលវិភាគ', created_at: new Date().toISOString() }
  ];

  syncMasterCatalogs();
  saveDB();
  logAudit(1, 'SYSTEM_INIT', 'system', null, 'Database initialized v6.0');
}

function saveDB() {
  try {
    const cleanDB = JSON.parse(JSON.stringify(DB));
    localStorage.setItem(STORAGE_KEY, JSON.stringify(cleanDB));
    
    if (typeof fbDB !== 'undefined' && currentUser) { 
      fbDB.ref('hr_data').set(cleanDB).then(() => {
        console.log('✅ Saved to Firebase');
      }).catch((error) => {
        console.error('❌ Firebase save error:', error);
      });
    }
    
    if (currentUser) {
      setTimeout(updateBadges, 100);
      window.dispatchEvent(new CustomEvent('hr-db-updated'));
    }
  } catch(e) {
    console.error('Save error', e);
  }
}

// =====================================================
// COMPANY LOGO
// =====================================================
function applyCompanyLogo() {
  const logo = DB.settings.companyLogo;
  const loginLogo = document.getElementById('loginLogo');
  const sidebarLogo = document.getElementById('sidebarLogo');
  if (logo) {
    if (loginLogo) loginLogo.innerHTML = `<img src="${logo}" class="w-full h-full object-cover">`;
    if (sidebarLogo) sidebarLogo.innerHTML = `<img src="${logo}" class="w-full h-full object-cover">`;
  }
}

function uploadCompanyLogo(input) {
  const file = input.files[0];
  if (!file) return;
  if (file.size > 2 * 1024 * 1024) return toast('❌ ' + (currentLang === 'km' ? 'រូបភាពធំពេក (អតិបរមា 2MB)' : 'Image too large (max 2MB)'), 'error');
  const reader = new FileReader();
  reader.onload = (e) => {
    DB.settings.companyLogo = e.target.result;
    saveDB();
    applyCompanyLogo();
    toast('✅ ' + t('savedMsg'));
    renderSettings();
  };
  reader.readAsDataURL(file);
}

// =====================================================
// NOTIFICATION BADGES
// =====================================================
function updateBadges() {
  const autoAlerts = typeof generateAutoNotifications === 'function' ? generateAutoNotifications() : [];
  const unreadAlerts = autoAlerts.filter(a => !a.isRead).length;
  const budgetAlerts = (DB.budgets || []).filter(b => b.status === 'active').filter(b => {
    const sum = typeof computeBudgetActualBreakdown === 'function' ? computeBudgetActualBreakdown(b) : { pct: 0 };
    return sum.pct >= (b.alert_threshold || 80);
  }).length;

  const badges = {
    'badge-dashboard': getDashboardBadgeCount(),
    'badge-employees': DB.employees.length,
    'badge-organization': DB.branches.length + DB.departments.length,
    'badge-attendance': getTodayAbsentCount(),
    'badge-leave': DB.leaves.filter(l => l.status === 'pending').length,
    'badge-payroll': getPendingPayrollCount(),
    'badge-budgets': budgetAlerts,
    'badge-documents': DB.documents.length,
    'badge-assets': DB.assets.length,
    'badge-contracts': DB.contracts.filter(c => c.status === 'active').length,
    'badge-inventory': DB.inventory.filter(i => i.quantity <= i.min_stock).length,
    'badge-suppliers': DB.suppliers.length,
    'badge-purchase': DB.purchaseOrders.filter(p => p.status === 'pending').length,
    'badge-notifications': unreadAlerts,
    'badge-audit': Math.min(DB.auditLogs.length, 99)
  };

  Object.entries(badges).forEach(([id, count]) => {
    const el = document.getElementById(id);
    if (!el) return;
    if (count > 0) {
      el.textContent = count > 99 ? '99+' : count;
      el.classList.remove('hidden');
    } else {
      el.classList.add('hidden');
    }
  });

  const notifBadge = document.getElementById('notifBadge');
  if (notifBadge) {
    if (unreadAlerts > 0) {
      notifBadge.textContent = unreadAlerts > 99 ? '99+' : unreadAlerts;
      notifBadge.classList.remove('hidden');
    } else {
      notifBadge.classList.add('hidden');
    }
  }
}

function getDashboardBadgeCount() {
  return DB.leaves.filter(l => l.status === 'pending').length +
         DB.purchaseOrders.filter(p => p.status === 'pending').length +
         DB.inventory.filter(i => i.quantity <= i.min_stock).length;
}

function getTodayAbsentCount() {
  const today = new Date().toISOString().split('T')[0];
  return DB.attendance.filter(a => a.work_date === today && a.status === 'absent').length;
}

function getPendingPayrollCount() {
  const now = new Date();
  return DB.payrolls.filter(p => p.period_month === now.getMonth()+1 && p.period_year === now.getFullYear() && p.status === 'draft').length;
}

// =====================================================
// NOTIFICATION PANEL
// =====================================================
function showNotifications() {
  const alerts = generateAutoNotifications();
  const unread = alerts.filter(a => !a.isRead).length;
  const km = currentLang === 'km';

  document.getElementById('modalContainer').classList.add('modal-lg');
  document.getElementById('modalContainer').classList.remove('modal-xl', 'modal-md');
  document.getElementById('modalTitle').textContent = `🔔 ${t('notificationsTitle')} (${unread} ${km ? 'ថ្មី' : 'unread'})`;

  document.getElementById('modalBody').innerHTML = `
    <div class="flex flex-wrap items-center justify-between gap-2 mb-4 pb-3 border-b">
      <div class="flex items-center gap-2 text-xs">
        <span class="badge badge-red">${alerts.filter(a => a.severity === 'critical').length} ${km ? 'បន្ទាន់' : 'Critical'}</span>
        <span class="badge badge-yellow">${alerts.filter(a => a.severity === 'warning').length} ${km ? 'ព្រមាន' : 'Warning'}</span>
        <span class="badge badge-blue">${alerts.filter(a => a.severity === 'info').length} ${km ? 'ព័ត៌មាន' : 'Info'}</span>
      </div>
      <div class="flex gap-2">
        ${unread > 0 ? `<button onclick="markAllNotificationsRead(); showNotifications();" class="btn btn-secondary btn-sm">✓ ${km ? 'អានទាំងអស់' : 'Mark All Read'}</button>` : ''}
        <button onclick="closeModal(); showPage('notifications');" class="btn btn-primary btn-sm">⚙️ ${km ? 'មជ្ឈមណ្ឌលជូនដំណឹង' : 'Open Center'}</button>
      </div>
    </div>
    ${alerts.length ? `
      <div class="space-y-2.5 max-h-[60vh] overflow-y-auto pr-1">
        ${alerts.slice(0, 25).map(a => {
          const sevBadge = a.severity === 'critical' ? 'badge-red' : (a.severity === 'warning' ? 'badge-yellow' : 'badge-blue');
          const sevLabel = a.severity === 'critical' ? (km ? 'បន្ទាន់' : 'Critical') : (a.severity === 'warning' ? (km ? 'ព្រមាន' : 'Warning') : (km ? 'ព័ត៌មាន' : 'Info'));
          return `
            <div class="notif-card ${a.isRead ? '' : 'unread'} flex items-start gap-3">
              <div class="w-9 h-9 rounded-lg flex items-center justify-center text-lg shrink-0 bg-slate-100">${a.icon}</div>
              <div class="flex-1 min-w-0 cursor-pointer" onclick="markNotificationRead('${escapeHtml(a.id)}'); closeModal(); showPage('${escapeHtml(a.targetPage)}');">
                <div class="flex items-center gap-2 flex-wrap">
                  <span class="font-semibold text-sm">${escapeHtml(a.title)}</span>
                  <span class="badge ${sevBadge}">${sevLabel}</span>
                  ${!a.isRead ? `<span class="w-2 h-2 rounded-full bg-blue-600 inline-block"></span>` : ''}
                </div>
                <div class="text-xs text-slate-600 mt-0.5">${escapeHtml(a.desc)}</div>
                <div class="text-[11px] text-blue-600 font-medium mt-1">${km ? 'ចុចដើម្បីបើកទំព័រ' : 'Click to inspect'} →</div>
              </div>
              <button onclick="dismissNotification('${escapeHtml(a.id)}'); showNotifications();" class="text-slate-400 hover:text-red-500 px-1.5 py-1 text-xs rounded" title="${km ? 'លាក់' : 'Dismiss'}">✕</button>
            </div>
          `;
        }).join('')}
      </div>
    ` : `<p class="text-center text-slate-400 py-10">${t('notifEmpty')}</p>`}
  `;

  openModal();
}

function runNotificationAction(idx) {
  const item = window._notifItems?.[idx];
  if (item?.action) item.action();
}

// =====================================================
// SESSION MANAGEMENT
// =====================================================
function startSessionTimer() {
  clearTimeout(sessionTimer);
  clearTimeout(warningTimer);
  if (countdownInterval) clearInterval(countdownInterval);
  
  const lastActivity = parseInt(sessionStorage.getItem(ACTIVITY_KEY) || Date.now());
  const elapsed = Date.now() - lastActivity;
  const remaining = SESSION_TIMEOUT - elapsed;
  
  if (remaining <= 0) { doLogout(true); return; }
  
  warningTimer = setTimeout(showSessionWarning, Math.max(0, remaining - SESSION_WARNING));
  sessionTimer = setTimeout(() => doLogout(true), remaining);
}

function extendSession() {
  sessionStorage.setItem(ACTIVITY_KEY, Date.now().toString());
  document.getElementById('sessionWarning').classList.add('hidden');
  if (countdownInterval) clearInterval(countdownInterval);
  startSessionTimer();
  toast(currentLang === 'km' ? '✅ បានបន្តវគ្គប្រើប្រាស់' : '✅ Session extended');
}

let activityThrottle = null;

function resetActivity() {
  if (!currentUser) return;
  sessionStorage.setItem(ACTIVITY_KEY, Date.now().toString());
  
  if (activityThrottle) return;
  activityThrottle = setTimeout(() => { activityThrottle = null; }, 30000);
  
  clearTimeout(sessionTimer);
  clearTimeout(warningTimer);
  if (countdownInterval) { clearInterval(countdownInterval); countdownInterval = null; }
  
  document.getElementById('sessionWarning')?.classList.add('hidden');
  
  warningTimer = setTimeout(showSessionWarning, SESSION_TIMEOUT - SESSION_WARNING);
  sessionTimer = setTimeout(() => doLogout(true), SESSION_TIMEOUT);
}

function showSessionWarning() {
  const w = document.getElementById('sessionWarning');
  if (!w) return;
  w.classList.remove('hidden');
  let countdown = 60;
  document.getElementById('sessionCountdown').textContent = countdown;
  countdownInterval = setInterval(() => {
    countdown--;
    document.getElementById('sessionCountdown').textContent = countdown;
    if (countdown <= 0) { 
      clearInterval(countdownInterval); 
      countdownInterval = null;
      doLogout(true); 
    }
  }, 1000);
}

['click', 'keydown', 'touchstart'].forEach(evt => {
  document.addEventListener(evt, debounce(resetActivity, 3000), { passive: true });
});

function getRoleLabel(role) {
  const labels = {
    'super_admin': '🔑 ' + t('roleSuperAdmin'),
    'hr_manager': '👔 ' + t('roleHrManager'),
    'accountant': '🧮 ' + t('roleAccountant'),
    'leader': '👤 ' + t('roleLeader'),
    'staff': '👤 ' + t('roleStaff')
  };
  return labels[role] || role;
}

// =====================================================
// LOGIN / LOGOUT
// =====================================================
// =====================================================
// FIXED AUTH + 2FA + FIREBASE SYNC
// =====================================================
let _pending2FA = null;

function generateOTP() {
  return Math.floor(100000 + Math.random() * 900000).toString();
}

function sendOTPEmail(otpCode, userObj) {
  const cfg = getEmailJSConfig();
  const templateParams = {
    to_email: cfg.toEmail,
    user_name: userObj.name || userObj.username,
    otp_code: otpCode
  };

  if (typeof showLoading === 'function') showLoading(true, 'កំពុងផ្ញើលេខកូដទៅ Gmail...');

  if (typeof emailjs === 'undefined') {
    if (typeof showLoading === 'function') showLoading(false);
    toast('❌ មិនទាន់បានផ្ទុក EmailJS ទេ។ សូមពិនិត្យអ៊ីនធឺណិត ឬបិទ 2FA នៅក្នុងការកំណត់។', 'error');
    return;
  }

  try { emailjs.init(cfg.publicKey); } catch(e) {}
  emailjs.send(cfg.serviceId, cfg.templateId, templateParams)
    .then(function(response) {
      console.log('✅ ផ្ញើអ៊ីមែលបានជោគជ័យ!', response.status);
      if (typeof showLoading === 'function') showLoading(false);
      showOTPModal(userObj);
    }, function(error) {
      console.error('❌ ការផ្ញើបរាជ័យ...', error);
      if (typeof showLoading === 'function') showLoading(false);
      toast('❌ ការផ្ញើលេខកូដ EmailJS បរាជ័យ។ សូមពិនិត្យ Key ក្នុងការកំណត់។', 'error');
    });
}
function forceHideWorkingOverlay() {
  const texts = ['Working...', 'កំពុងដំណើរការ...'];
  document.querySelectorAll('div, section, span, p').forEach(el => {
    const txt = (el.textContent || '').trim();
    if (texts.includes(txt) && el.offsetParent !== null) {
      const box =
        el.closest('#loading, #loadingOverlay, [id*="loading" i], .fixed, [class*="fixed"], [style*="position: fixed"]') ||
        el;
      box.classList.add('hidden');
      box.style.setProperty('display', 'none', 'important');
    }
  });
}
function hideAllLoadingOverlays() {
  const keywords = ['working', 'កំពុងដំណើរការ'];

  document.querySelectorAll('div, section, span, p').forEach(el => {
    const rawText = (el.textContent || '').trim().toLowerCase();
    const matchesLoadingText = keywords.some(k => rawText.includes(k));
    const isSmallOrOverlay = rawText.length > 0 && rawText.length < 40;

    if (matchesLoadingText && isSmallOrOverlay) {
      const box =
        el.closest('#loading, #loadingOverlay, [id*="loading" i], [class*="loading" i], .fixed, [class*="fixed"], [style*="position: fixed"]') ||
        el;
      box.classList.add('hidden');
      box.style.setProperty('display', 'none', 'important');
      box.style.setProperty('pointer-events', 'none', 'important');
    }
  });
}
function showOTPModal(userObj) {
  const modal = document.getElementById('modal');
  const modalTitle = document.getElementById('modalTitle');
  const modalBody = document.getElementById('modalBody');

  modalTitle.innerHTML = '🔐 ការផ្ទៀងផ្ទាត់សុវត្ថិភាព (2FA)';
  modalBody.innerHTML = `
    <div class="text-center mb-4">
      <p class="text-sm text-slate-700">លេខកូដ 6 ខ្ទង់ ត្រូវបានផ្ញើទៅ Gmail៖<br><b>${escapeHtml(getEmailJSConfig().toEmail)}</b></p>
    </div>
    <div id="otpError" class="hidden bg-red-50 text-red-700 p-2 rounded mb-3 text-xs"></div>
    <form onsubmit="verifyOTP(event)" class="space-y-4">
      <div>
        <input id="otpInput" type="text" inputmode="numeric" maxlength="6" class="input text-center text-2xl font-bold tracking-widest" placeholder="••••••" required autofocus>
      </div>
      <button type="submit" class="btn btn-primary w-full">ផ្ទៀងផ្ទាត់</button>
    </form>
  `;

  modal.classList.remove('hidden');
  modal.classList.add('flex');
  setTimeout(() => document.getElementById('otpInput')?.focus(), 80);
  if (modal) {
    modal.classList.remove('hidden');
    modal.classList.add('flex');
    modal.style.setProperty('z-index', '99999', 'important');
    modal.style.setProperty('opacity', '1', 'important');
  }

  hideAllLoadingOverlays();
  setTimeout(hideAllLoadingOverlays, 100);
  setTimeout(hideAllLoadingOverlays, 500);
}

function verifyOTP(event) {
  event.preventDefault();
  const inputCode = (document.getElementById('otpInput')?.value || '').trim();
  const errBox = document.getElementById('otpError');

  if (!_pending2FA || Date.now() > _pending2FA.expiresAt) {
    _pending2FA = null;
    errBox.textContent = '❌ លេខកូដផុតកំណត់ហើយ។ សូម Login ម្ដងទៀត។';
    errBox.classList.remove('hidden');
    return;
  }

  if (inputCode === _pending2FA.code) {
    const loggedUser = _pending2FA.user;
    _pending2FA = null;

    currentUser = loggedUser;
    sessionStorage.setItem(SESSION_KEY, JSON.stringify(currentUser));
    sessionStorage.setItem(ACTIVITY_KEY, Date.now().toString());
    if (typeof startSessionTimer === 'function') startSessionTimer();

    if (typeof closeModal === 'function') closeModal();
    document.getElementById('loginScreen').classList.add('hidden');
    document.getElementById('appScreen').classList.remove('hidden');

    const nameEl = document.getElementById('userName');
    const roleEl = document.getElementById('userRole');
    const avatarEl = document.getElementById('userAvatar');
    if (nameEl) nameEl.textContent = currentUser.name || currentUser.username;
    if (roleEl) roleEl.textContent = typeof getRoleLabel === 'function' ? getRoleLabel(currentUser.role) : currentUser.role;
    if (avatarEl) avatarEl.textContent = (currentUser.name || currentUser.username || 'U').charAt(0).toUpperCase();

    const settingsMenu = document.getElementById('menu-settings');
    if (settingsMenu) settingsMenu.classList.toggle('hidden', currentUser.role !== 'super_admin');
    if (typeof logAudit === 'function') logAudit(currentUser.id, 'LOGIN', 'auth', currentUser.id, `2FA Login: ${currentUser.username}`);
    if (typeof updateBadges === 'function') updateBadges();
    if (typeof showPage === 'function') showPage('dashboard');
    if (typeof toast === 'function') toast('✅ ចូលប្រើប្រាស់ជោគជ័យ');
  } else {
    errBox.textContent = '❌ លេខកូដមិនត្រឹមត្រូវ។ សូមព្យាយាមម្តងទៀត។';
    errBox.classList.remove('hidden');
    const inp = document.getElementById('otpInput');
    if (inp) { inp.value = ''; inp.focus(); }
  }
}

async function doLogin(event) {
  event.preventDefault();
  const usernameInput = (document.getElementById('loginUser')?.value || '').trim().toLowerCase();
  const passwordInput = document.getElementById('loginPass')?.value || '';
  const errorBox = document.getElementById('loginError');
  if (errorBox) errorBox.classList.add('hidden');

  try {
    if (typeof showLoading === 'function') showLoading(true, 'កំពុងផ្ទៀងផ្ទាត់...');

    // ផ្ទៀងផ្ទាត់ពី DB.users (ដែល sync ពី Firebase hr_data/users) ឬ localStorage
    let candidateUsers = Array.isArray(DB.users) && DB.users.length ? DB.users : [];

    if (!candidateUsers.length && typeof fbDB !== 'undefined') {
      const hrSnap = await fbDB.ref('hr_data/users').once('value');
      const hrUsers = hrSnap.val();
      if (Array.isArray(hrUsers)) candidateUsers = hrUsers;
      else if (hrUsers && typeof hrUsers === 'object') candidateUsers = Object.values(hrUsers);

      if (!candidateUsers.length) {
        const rootSnap = await fbDB.ref('users').once('value');
        const rootUsers = rootSnap.val();
        if (Array.isArray(rootUsers)) candidateUsers = rootUsers;
        else if (rootUsers && typeof rootUsers === 'object') candidateUsers = Object.values(rootUsers);
      }
    }

    const matchedUser = candidateUsers.find(u => {
      if (!u) return false;
      const uname = String(u.username || '').trim().toLowerCase();
      const email = String(u.email || '').trim().toLowerCase();
      return uname === usernameInput || (email && email === usernameInput);
    });

    if (!matchedUser) {
      throw new Error('ឈ្មោះអ្នកប្រើ ឬលេខសម្ងាត់មិនត្រឹមត្រូវ');
    }

    const storedHash = matchedUser.passwordHash || matchedUser.password || '';
    let isValid = false;

    if (typeof verifyPassword === 'function') {
      isValid = verifyPassword(passwordInput, storedHash);
    }
    if (!isValid && storedHash && !storedHash.startsWith('$2') && !storedHash.startsWith('simple$')) {
      isValid = passwordInput === storedHash;
    }

    if (!isValid) {
      throw new Error('ឈ្មោះអ្នកប្រើ ឬលេខសម្ងាត់មិនត្រឹមត្រូវ');
    }

    if (typeof showLoading === 'function') showLoading(false);

    const cfg2FA = getEmailJSConfig();
    if (!cfg2FA.enabled) {
      currentUser = matchedUser;
      sessionStorage.setItem(SESSION_KEY, JSON.stringify(currentUser));
      sessionStorage.setItem(ACTIVITY_KEY, Date.now().toString());
      if (typeof startSessionTimer === 'function') startSessionTimer();
      document.getElementById('loginScreen').classList.add('hidden');
      document.getElementById('appScreen').classList.remove('hidden');
      document.getElementById('userName').textContent = currentUser.name || currentUser.username;
      document.getElementById('userRole').textContent = typeof getRoleLabel === 'function' ? getRoleLabel(currentUser.role) : currentUser.role;
      document.getElementById('userAvatar').textContent = (currentUser.name || currentUser.username || 'U').charAt(0).toUpperCase();
      const settingsMenu = document.getElementById('menu-settings');
      if (settingsMenu) settingsMenu.classList.toggle('hidden', currentUser.role !== 'super_admin');
      if (typeof logAudit === 'function') logAudit(currentUser.id, 'LOGIN', 'auth', currentUser.id, `Login: ${currentUser.username}`);
      if (typeof updateBadges === 'function') updateBadges();
      if (typeof showPage === 'function') showPage('dashboard');
      if (typeof toast === 'function') toast('✅ ចូលប្រើប្រាស់ជោគជ័យ');
      return;
    }

    const otp = generateOTP();
    _pending2FA = {
      code: otp,
      user: matchedUser,
      expiresAt: Date.now() + 5 * 60 * 1000
    };
    sendOTPEmail(otp, matchedUser);
  } catch (err) {
    if (typeof showLoading === 'function') showLoading(false);
    console.error('Login error:', err);
    if (errorBox) {
      errorBox.textContent = err.message || 'ឈ្មោះអ្នកប្រើ ឬលេខសម្ងាត់មិនត្រឹមត្រូវ';
      errorBox.classList.remove('hidden');
    }
  }
}

function doLogout(auto = false) {
  if (typeof fbAuth !== 'undefined') {
    fbAuth.signOut().catch(() => {});
  }
  
  if (!auto && !confirm(currentLang === 'km' ? 'តើអ្នកចង់ចាកចេញពីប្រព័ន្ធមែនទេ?' : 'Sign out of the system?')) return;
  if (currentUser) logAudit(currentUser.id, 'LOGOUT', 'auth', null, auto ? 'Auto logout' : 'Logout');
  currentUser = null;
  sessionStorage.removeItem(SESSION_KEY);
  sessionStorage.removeItem(ACTIVITY_KEY);
  clearTimeout(sessionTimer);
  clearTimeout(warningTimer);
  if (countdownInterval) clearInterval(countdownInterval);
  document.getElementById('sessionWarning').classList.add('hidden');
  document.getElementById('loginScreen').classList.remove('hidden');
  document.getElementById('appScreen').classList.add('hidden');
  saveDB();
  if (auto) toast(currentLang === 'km' ? '⏱️ វគ្គប្រើប្រាស់ផុតកំណត់ - សូមចូលម្តងទៀត' : '⏱️ Session expired - Please sign in again', 'error');
}

// =====================================================
// NAVIGATION
// =====================================================
const PAGE_META = {
  dashboard: () => [t('pageDashboard'), t('pageDashboardSub')],
  employees: () => [t('pageEmployees'), t('pageEmployeesSub')],
  orgchart: () => [t('pageOrgchart'), t('pageOrgchartSub')],
  organization: () => [t('pageOrganization'), t('pageOrganizationSub')],
  positions: () => [t('pagePositions'), t('pagePositionsSub')],
  attendance: () => [t('pageAttendance'), t('pageAttendanceSub')],
  leave: () => [t('pageLeave'), t('pageLeaveSub')],
  payroll: () => [t('pagePayroll'), t('pagePayrollSub')],
  budgets: () => [t('pageBudgets'), t('pageBudgetsSub')],
  documents: () => [t('pageDocuments'), t('pageDocumentsSub')],
  assets: () => [t('pageAssets'), t('pageAssetsSub')],
  assetDashboard: () => [t('pageAssetDashboard'), t('pageAssetDashboardSub')],
  assetHistory: () => [t('pageAssetHistory'), t('pageAssetHistorySub')],
  assetIssues: () => [t('pageAssetIssues'), t('pageAssetIssuesSub')],
  contracts: () => [t('pageContracts'), t('pageContractsSub')],
  inventory: () => [t('pageInventory'), t('pageInventorySub')],
  suppliers: () => [t('pageSuppliers'), t('pageSuppliersSub')],
  purchase: () => [t('pagePurchase'), t('pagePurchaseSub')],
  reports: () => [t('pageReports'), t('pageReportsSub')],
  notifications: () => [t('pageNotifications'), t('pageNotificationsSub')],
  audit: () => [t('pageAudit'), t('pageAuditSub')],
  settings: () => [t('pageSettings'), t('pageSettingsSub')],
  vehicles: () => [t('pageVehicles'), t('pageVehiclesSub')]
};


// =====================================================
// DASHBOARD
// =====================================================
function renderDashboard() {
  const totalEmp = DB.employees.length;
  const activeEmp = DB.employees.filter(e => ['active','probation','on_leave'].includes(e.status)).length;
  const totalSalary = DB.employees.filter(e => ['active','probation','on_leave'].includes(e.status)).reduce((s, e) => s + (e.base_salary || 0), 0);
  const pendingLeaves = DB.leaves.filter(l => l.status === 'pending').length;
  const lowStock = DB.inventory.filter(i => i.quantity <= i.min_stock).length;
  const pendingPOs = DB.purchaseOrders.filter(p => p.status === 'pending').length;
  const pendingPayrolls = getPendingPayrollCount();

  document.getElementById('pageContent').innerHTML = `
    <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
      ${kpiCardWithBadge('👥', t('dashTotalEmp'), totalEmp, `${activeEmp} ${t('dashActiveEmp')}`, '#3b82f6', 'employees', 0)}
      ${kpiCardWithBadge('🏢', t('dashDept'), DB.departments.length, `${DB.branches.length} ${t('dashBranch')}`, '#10b981', 'organization', 0)}
      ${kpiCardWithBadge('💰', t('dashTotalSalary'), '$'+totalSalary.toLocaleString(), pendingPayrolls > 0 ? `${pendingPayrolls} ${t('dashPending')}` : t('dashMonthly'), '#8b5cf6', 'payroll', pendingPayrolls)}
      ${kpiCardWithBadge('⚠️', t('dashLowStock'), lowStock, lowStock > 0 ? t('dashNeedOrder') : t('dashEnough'), '#ef4444', 'inventory', lowStock)}
    </div>

    <div class="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
      <div onclick="showPage('leave')" class="card card-click flex items-center gap-4 relative">
        ${pendingLeaves > 0 ? `<div class="kpi-badge">${pendingLeaves}</div>` : ''}
        <div class="w-14 h-14 text-yellow-600 bg-yellow-50 rounded-xl flex items-center justify-center text-2xl">🏖️</div>
        <div><div class="text-sm text-slate-500">${t('dashPendingLeave')}</div><div class="text-2xl font-bold">${pendingLeaves}</div><div class="text-xs text-blue-500">${t('dashClick')} →</div></div>
      </div>
      <div onclick="showPage('purchase')" class="card card-click flex items-center gap-4 relative">
        ${pendingPOs > 0 ? `<div class="kpi-badge">${pendingPOs}</div>` : ''}
        <div class="w-14 h-14 text-blue-600 bg-blue-50 rounded-xl flex items-center justify-center text-2xl">🛒</div>
        <div><div class="text-sm text-slate-500">${t('dashPendingPO')}</div><div class="text-2xl font-bold">${pendingPOs}</div><div class="text-xs text-blue-500">${t('dashClick')} →</div></div>
      </div>
      <div onclick="showPage('contracts')" class="card card-click flex items-center gap-4">
        <div class="w-14 h-14 text-green-600 bg-green-50 rounded-xl flex items-center justify-center text-2xl">📝</div>
        <div><div class="text-sm text-slate-500">${t('dashActiveContract')}</div><div class="text-2xl font-bold">${DB.contracts.filter(c => c.status === 'active').length}</div><div class="text-xs text-blue-500">${t('dashClick')} →</div></div>
      </div>
    </div>

    ${(() => {
      const bStats = computeOverallBudgetStats();
      const alerts = generateAutoNotifications();
      const critCount = alerts.filter(a => a.severity === 'critical' && !a.isRead).length;
      const km = currentLang === 'km';
      return `
        <div class="grid grid-cols-1 lg:grid-cols-2 gap-4 mb-6">
          <div onclick="showPage('budgets')" class="card card-click">
            <div class="flex items-center justify-between mb-2">
              <div class="font-bold text-sm flex items-center gap-2"><span>💳</span><span>${km ? 'ទិដ្ឋភាពថវិកា និងចំណាយសរុប' : 'Budget vs Actual Spend'}</span></div>
              <span class="badge ${bStats.pct >= 100 ? 'badge-red' : bStats.pct >= 80 ? 'badge-yellow' : 'badge-green'}">${bStats.pct.toFixed(1)}%</span>
            </div>
            <div class="flex items-baseline justify-between mb-2">
              <div class="text-xl font-bold font-mono-num">$${bStats.totalSpent.toLocaleString(undefined,{maximumFractionDigits:2})} <span class="text-xs font-normal text-slate-500">/ $${bStats.totalAllocated.toLocaleString(undefined,{maximumFractionDigits:2})}</span></div>
              <div class="text-xs text-slate-500">${km ? 'នៅសល់' : 'Remaining'}: <b class="${bStats.remaining < 0 ? 'text-red-600' : 'text-emerald-600'}">$${bStats.remaining.toLocaleString(undefined,{maximumFractionDigits:2})}</b></div>
            </div>
            <div class="budget-bar-track"><div class="budget-bar-fill" style="width:${Math.min(100, bStats.pct)}%; background:${bStats.pct >= 100 ? '#dc2626' : bStats.pct >= 80 ? '#d97706' : '#16a34a'};"></div></div>
          </div>
          <div class="card flex items-center justify-between gap-4">
            <div class="cursor-pointer flex-1" onclick="showPage('notifications')">
              <div class="font-bold text-sm flex items-center gap-2"><span>🔔</span><span>${km ? 'ការជូនដំណឹងស្វ័យប្រវត្តិសកម្ម' : 'Active Auto-Notifications'}</span></div>
              <div class="text-xs text-slate-500 mt-1">${km ? `មានការជូនដំណឹង ${alerts.length} ករណី (${critCount} បន្ទាន់មិនទាន់អាន)` : `${alerts.length} active alerts (${critCount} unread critical)`}</div>
            </div>
            <div class="flex gap-2 shrink-0">
              <button onclick="openQuickAssetSearch()" class="btn btn-secondary btn-sm">🔍 Ctrl+K</button>
              <button onclick="showPage('notifications')" class="btn btn-primary btn-sm">${km ? 'ពិនិត្យ' : 'Review'}</button>
            </div>
          </div>
        </div>
      `;
    })()}

    <div class="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
      <div class="card">
        <h3 class="font-bold mb-4">${t('dashEmpByDept')}</h3>
        <div class="static-chart"><canvas id="chartDept" height="200"></canvas></div>
      </div>
      <div class="card">
        <h3 class="font-bold mb-4">${t('dashAttendance7d')}</h3>
        <div class="static-chart"><canvas id="chartAtt" height="200"></canvas></div>
      </div>
    </div>

    <div class="grid grid-cols-1 lg:grid-cols-2 gap-6">
      <div class="card">
        <div class="flex justify-between items-center mb-4">
          <h3 class="font-bold">${t('dashPendingLeaves')} ${pendingLeaves > 0 ? `<span class="badge badge-red">${pendingLeaves}</span>` : ''}</h3>
          <button onclick="showPage('leave')" class="text-sm text-blue-600 hover:underline">${t('dashViewAll')} →</button>
        </div>
        ${DB.leaves.filter(l => l.status === 'pending').slice(0, 5).map(l => `
          <div class="flex items-center justify-between p-3 border-b last:border-0">
            <div>
              <div class="font-medium text-sm">${escapeHtml(getEmpName(l.employee_id))}</div>
              <div class="text-xs text-slate-500">${escapeHtml(getLeaveType(l.leave_type_id))} · ${l.total_days} ${t('leaveDays')}</div>
            </div>
            <button onclick="event.stopPropagation();approveLeave(${l.id})" class="btn btn-success btn-sm">${t('approve')}</button>
          </div>
        `).join('') || `<p class="text-center text-slate-400 py-4">${t('empNoData')}</p>`}
      </div>

      <div class="card">
        <h3 class="font-bold mb-4">${t('dashRecentActivity')}</h3>
        <div class="space-y-2 max-h-80 overflow-y-auto">
          ${DB.auditLogs.slice(-8).reverse().map(a => `
            <div class="flex items-center gap-3 p-2 hover:bg-slate-50 rounded-lg">
              <div class="w-8 h-8 bg-blue-100 text-blue-600 rounded-full flex items-center justify-center text-xs font-bold">${escapeHtml((getUserName(a.user_id) || 'S')[0])}</div>
              <div class="flex-1">
                <div class="text-sm font-medium">${escapeHtml(getUserName(a.user_id) || 'System')}</div>
                <div class="text-xs text-slate-500">${escapeHtml(a.description || a.action)}</div>
              </div>
              <div class="text-xs text-slate-400">${timeAgo(a.created_at)}</div>
            </div>
          `).join('') || `<p class="text-center text-slate-400 py-4">${t('empNoData')}</p>`}
        </div>
      </div>
    </div>
  `;
  
  setTimeout(() => {
    Object.values(charts).forEach(c => c?.destroy());
    charts = {};
    const dc = DB.departments.map(d => ({ name: d.code, count: DB.employees.filter(e => e.department_id === d.id).length }));
    const chartDeptEl = document.getElementById('chartDept');
    if (chartDeptEl) {
      charts.dept = new Chart(chartDeptEl, {
        type: 'doughnut',
        data: { labels: dc.map(d => d.name), datasets: [{ data: dc.map(d => d.count), backgroundColor: ['#3b82f6','#10b981','#f59e0b','#8b5cf6','#ef4444','#06b6d4'] }] },
        options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { position: 'bottom' } }, animation: false }
      });
    }
    const last7 = [...Array(7)].map((_, i) => { const d = new Date(); d.setDate(d.getDate() - i); return d.toISOString().split('T')[0]; }).reverse();
    const ad = last7.map(d => { const r = DB.attendance.filter(a => a.work_date === d); return { p: r.filter(x => x.status === 'present').length, l: r.filter(x => x.status === 'late').length, a: r.filter(x => x.status === 'absent').length }; });
    const chartAttEl = document.getElementById('chartAtt');
    if (chartAttEl) {
      charts.att = new Chart(chartAttEl, {
        type: 'bar',
        data: { labels: last7.map(d => d.slice(5)), datasets: [
          { label: t('stPresent'), data: ad.map(a => a.p), backgroundColor: '#10b981' },
          { label: t('stLate'), data: ad.map(a => a.l), backgroundColor: '#f59e0b' },
          { label: t('stAbsent'), data: ad.map(a => a.a), backgroundColor: '#ef4444' }
        ] },
        options: { responsive: true, maintainAspectRatio: false, scales: { x: { stacked: true }, y: { stacked: true } }, animation: false }
      });
    }
  }, 50);
}
function kpiCardWithBadge(icon, label, value, sub, color, page, badgeCount) {
  return `<div onclick="showPage('${page}')" class="kpi-modern card-click relative">
    ${badgeCount > 0 ? `<div class="kpi-badge font-mono-num">${badgeCount > 99 ? '99+' : badgeCount}</div>` : ''}
    <div class="flex items-center justify-between mb-3 gap-2">
      <span class="text-xs font-semibold text-slate-500 truncate">${label}</span>
      <div class="w-9 h-9 rounded-lg flex items-center justify-center text-lg shrink-0" style="background:${color}18;color:${color};">${icon}</div>
    </div>
    <div class="text-2xl sm:text-3xl font-bold text-slate-900 font-mono-num">${value}</div>
    <div class="text-xs text-slate-500 mt-1.5 flex items-center justify-between">
      <span>${sub}</span>
      <span class="text-blue-600 font-semibold">→</span>
    </div>
  </div>`;
}
// =====================================================
// BULK IMPORT EMPLOYEES
// =====================================================
function importEmployeesExcel(input) {
  const file = input.files[0];
  if (!file) return;
  
  withLoading('កំពុងនាំចូល...', () => {
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const data = new Uint8Array(e.target.result);
        const workbook = XLSX.read(data, { type: 'array' });
        const sheet = workbook.Sheets[workbook.SheetNames[0]];
        const rows = XLSX.utils.sheet_to_json(sheet);
        
        if (!rows.length) return toast('❌ ឯកសារទទេ', 'error');
        
        let added = 0, skipped = 0;
        rows.forEach(row => {
          const fn = String(row['FirstName'] || row['first_name'] || '').trim();
          const ln = String(row['LastName'] || row['last_name'] || '').trim();
          if (!fn || !ln) { skipped++; return; }
          
          const empId = String(row['EmployeeID'] || row['employee_id'] || '').trim();
          if (empId && DB.employees.find(x => x.employee_id === empId)) { skipped++; return; }
          
          const newId = DB.nextId.emp++;
          DB.employees.push({
            id: newId,
            code: 'EMP' + String(newId).padStart(4, '0'),
            employee_id: empId,
            first_name: fn, last_name: ln, full_name: fn + ' ' + ln,
            gender: String(row['Gender'] || 'M').toUpperCase().startsWith('F') ? 'F' : 'M',
            date_of_birth: row['DOB'] || '',
            nationality: row['Nationality'] || 'Khmer',
            marital_status: row['MaritalStatus'] || 'single',
            national_id: String(row['NationalID'] || ''),
            phone: String(row['Phone'] || ''),
            email: String(row['Email'] || ''),
            current_address: String(row['Address'] || ''),
            emergency_name: String(row['EmergencyName'] || 'Family'),
            emergency_relationship: 'Spouse',
            emergency_phone: String(row['EmergencyPhone'] || row['Phone'] || ''),
            branch_id: 1,
            department_id: null,
            position_id: DB.positions[0]?.id || null,
            grade_id: DB.jobGrades[0]?.id || null,
            hire_date: row['HireDate'] || new Date().toISOString().split('T')[0],
            employment_type: 'full_time',
            status: 'active',
            base_salary: +row['Salary'] || 0,
            salary_currency: 'USD',
            education: [], skills: [], employment_history: [],
            documents: [], photo: null, insurances: [],
            created_at: new Date().toISOString()
          });
          added++;
        });
        
        logAudit(currentUser.id, 'BULK_IMPORT', 'employee', null, `Imported ${added}, skipped ${skipped}`);
        saveDB(); filterEmployees();
        toast(`✅ នាំចូលបាន ${added} នាក់ (រំលង ${skipped})`);
      } catch(err) {
        console.error(err);
        toast('❌ ឯកសារមិនត្រឹមត្រូវ', 'error');
      }
    };
    reader.readAsArrayBuffer(file);
  });
  
  input.value = '';
}
// =====================================================
// EMPLOYEE MASTER
// =====================================================
let empPage = 1;
let empLimit = 10;
function hasEmpNssf(e) {
  return Boolean(
    e.has_nssf ||
    (e.nssf_no && String(e.nssf_no).trim()) ||
    (e.insurances || []).some(i => String(i.type || '').toUpperCase().includes('NSSF') || String(i.type || '').includes('ប.ស.ស'))
  );
}

function getEmpNssfNo(e) {
  if (e.nssf_no && String(e.nssf_no).trim()) return String(e.nssf_no).trim();
  const ins = (e.insurances || []).find(i => String(i.type || '').toUpperCase().includes('NSSF') || String(i.type || '').includes('ប.ស.ស'));
  return ins?.card_no || '';
}

function hasEmpTax(e) {
  return Boolean(
    e.tax_declared ||
    (e.tax_name && String(e.tax_name).trim()) ||
    (e.tax_tin && String(e.tax_tin).trim())
  );
}

function renderEmployees() {
  const activeEmps = DB.employees.filter(e => e.status !== 'resigned' && e.status !== 'terminated');
  const nssfCount = activeEmps.filter(hasEmpNssf).length;
  const taxCount = activeEmps.filter(hasEmpTax).length;

  document.getElementById('pageContent').innerHTML = `
    <div class="card">
      <div class="grid grid-cols-2 md:grid-cols-6 gap-3 mb-4">
        <div class="text-center p-3 bg-blue-50 rounded-lg">
          <div class="text-xl font-bold text-blue-600">${DB.employees.length}</div>
          <div class="text-xs text-slate-500">${t('dashTotalEmp')}</div>
        </div>
        <div class="text-center p-3 bg-green-50 rounded-lg">
          <div class="text-xl font-bold text-green-600">${DB.employees.filter(e => e.status === 'active').length}</div>
          <div class="text-xs text-slate-500">${t('stActive')}</div>
        </div>
        <div class="text-center p-3 bg-cyan-50 rounded-lg">
          <div class="text-xl font-bold text-cyan-600">${nssfCount}</div>
          <div class="text-xs text-slate-500">មាន ប.ស.ស (NSSF)</div>
        </div>
        <div class="text-center p-3 bg-amber-50 rounded-lg">
          <div class="text-xl font-bold text-amber-600">${taxCount}</div>
          <div class="text-xs text-slate-500">បុគ្គលិកប្រកាសពន្ធ</div>
        </div>
        <div class="text-center p-3 bg-purple-50 rounded-lg">
          <div class="text-xl font-bold text-purple-600">${DB.departments.length}</div>
          <div class="text-xs text-slate-500">${t('dashDept')}</div>
        </div>
        <div class="text-center p-3 bg-orange-50 rounded-lg">
          <div class="text-xl font-bold text-orange-600">${DB.branches.length}</div>
          <div class="text-xs text-slate-500">${t('dashBranch')}</div>
        </div>
      </div>

      <div class="flex flex-wrap justify-between items-center gap-3 mb-4">
        <div class="flex gap-2 flex-wrap">
          <input id="empSearch" oninput="debounceFilterEmployees()" placeholder="ស្វែងរកឈ្មោះ, លេខ ប.ស.ស, លេខពន្ធ..." class="input" style="width:240px;">
          <select id="empStatusF" onchange="empPage=1;filterEmployees()" class="input" style="width:150px;">
            <option value="">${t('empAllStatus')}</option>
            ${renderCatalogOptions(MASTER_CATALOGS.empStatus)}
          </select>
          <select id="empDeptF" onchange="empPage=1;filterEmployees()" class="input" style="width:165px;">
            <option value="">-- ${t('empDept')} (${t('all')}) --</option>
            ${DB.departments.map(d => `<option value="${d.id}">${escapeHtml(locName(d))}</option>`).join('')}
          </select>
          <select id="empNssfF" onchange="empPage=1;filterEmployees()" class="input" style="width:165px;">
            <option value="">-- ប.ស.ស (ទាំងអស់) --</option>
            <option value="has">មាន ប.ស.ស (NSSF)</option>
            <option value="none">គ្មាន ប.ស.ស</option>
          </select>
          <select id="empTaxF" onchange="empPage=1;filterEmployees()" class="input" style="width:185px;">
            <option value="">-- ប្រកាសពន្ធ (ទាំងអស់) --</option>
            <option value="has">មានឈ្មោះប្រកាសពន្ធ</option>
            <option value="none">មិនទាន់ប្រកាសពន្ធ</option>
          </select>
          <select id="empRouteF" onchange="empPage=1;filterEmployees()" class="input" style="width:150px;">
            <option value="">-- ${t('empRouteType')} --</option>
            ${renderCatalogOptions(MASTER_CATALOGS.routeType)}
          </select>
          <select id="empTruckF" onchange="empPage=1;filterEmployees()" class="input" style="width:150px;">
            <option value="">-- ${t('empTruckType')} --</option>
            ${renderCatalogOptions(MASTER_CATALOGS.truckType)}
          </select>
          <select id="empYearF" onchange="empPage=1;filterEmployees()" class="input" style="width:150px;">
            <option value="">-- ${t('empServiceYears')} --</option>
            <option value="less_1">ក្រោម ១ ឆ្នាំ</option>
            <option value="1_3">១ ដល់ ៣ ឆ្នាំ</option>
            <option value="3_6">៣ ដល់ ៦ ឆ្នាំ</option>
            <option value="6_10">៦ ដល់ ១០ ឆ្នាំ</option>
            <option value="10_15">១០ ដល់ ១៥ ឆ្នាំ</option>
            <option value="over_15">លើសពី ១៥ ឆ្នាំ</option>
          </select>
          <select id="empBranchF" onchange="empPage=1;filterEmployees()" class="input" style="width:160px;">
            <option value="">-- ${t('empBranch')} (${t('all')}) --</option>
            ${DB.branches.map(b => `<option value="${b.id}">${escapeHtml(locName(b))}</option>`).join('')}
          </select>
          <select id="empLimit" onchange="empLimit=+this.value;empPage=1;filterEmployees()" class="input" style="width:105px;">
            <option value="10">10 ${t('empPerPage')}</option>
            <option value="20">20 ${t('empPerPage')}</option>
            <option value="50">50 ${t('empPerPage')}</option>
          </select>
          <button onclick="resetEmpFilters()" class="btn btn-secondary">🔄 សម្អាត Filter</button>
        </div>
        <div class="flex gap-2 flex-wrap">
          ${canCreate() ? `
          <label class="btn btn-secondary cursor-pointer">
            📤 ${t('import')}
            <input type="file" accept=".xlsx,.xls,.csv" class="hidden" onchange="importEmployeesExcel(this)">
          </label>` : ''}
          <button onclick="exportEmployeesReportExcel()" class="btn btn-secondary">📊 របាយការណ៍ Excel</button>
          <button onclick="exportEmployeesReportPDF2()" class="btn btn-secondary">📕 របាយការណ៍ PDF</button>
          ${canCreate() ? `<button onclick="openEmpForm()" class="btn btn-primary">${t('empAdd')}</button>` : ''}
          ${canEdit() ? `<button onclick="openBulkTransferModal()" class="btn btn-warning">${t('empBulkTransfer')}</button>` : ''}
        </div>
      </div>

      <div class="overflow-x-auto">
        <table class="w-full text-sm">
          <thead class="bg-slate-50 border-b-2">
            <tr>
              <th class="text-left p-3">${t('empPhoto')}</th>
              <th class="text-left p-3">${t('empID')}</th>
              <th class="text-left p-3">${t('empCode')}</th>
              <th class="text-left p-3">${t('empName')}</th>
              <th class="text-left p-3">${t('empDept')}</th>
              <th class="text-left p-3">${t('empPosition')}</th>
              <th class="text-left p-3">ប.ស.ស & ប្រកាសពន្ធ</th>
              <th class="text-left p-3">ផ្លូវ / រថយន្ត</th>
              <th class="text-left p-3">${t('empServiceYears')}</th>
              <th class="text-left p-3">${t('empStatus')}</th>
              <th class="text-center p-3">📎 ${t('documents')}</th>
              <th class="text-right p-3">${t('empActions')}</th>
            </tr>
          </thead>
          <tbody id="empTableBody"></tbody>
        </table>
      </div>
      <div class="flex justify-between items-center mt-4" id="empPagination"></div>
    </div>
  `;
  filterEmployees();
}

function resetEmpFilters() {
  ['empSearch', 'empStatusF', 'empDeptF', 'empBranchF', 'empNssfF', 'empTaxF', 'empRouteF', 'empTruckF', 'empYearF'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.value = '';
  });
  empPage = 1;
  filterEmployees();
}

function calculateYearsOfService(hireDate) {
  if (!hireDate) return '-';
  const d = getServiceDuration(hireDate);
  if (d.years <= 0) {
    if (d.months <= 0) return t('lessThanMonth');
    return `${d.months} ${t('monthsUnit')}`;
  }
  if (d.months > 0) {
    return `${d.years} ${t('yearsUnit')} ${d.months} ${t('monthsUnit')}`;
  }
  return `${d.years} ${t('yearsUnit')}`;
}

const debounceFilterEmployees = debounce(() => { empPage = 1; filterEmployees(); }, 250);

function getFilteredEmployeesList() {
  const q = (document.getElementById('empSearch')?.value || '').toLowerCase();
  const st = document.getElementById('empStatusF')?.value || '';
  const deptId = +document.getElementById('empDeptF')?.value || null;
  const branchId = +document.getElementById('empBranchF')?.value || null;
  const nssfF = document.getElementById('empNssfF')?.value || '';
  const taxF = document.getElementById('empTaxF')?.value || '';
  const routeF = document.getElementById('empRouteF')?.value || '';
  const truckF = document.getElementById('empTruckF')?.value || '';
  const yearF = document.getElementById('empYearF')?.value || '';

  return DB.employees.filter(e => {
    const yearsOfService = calculateYearsOfService(e.hire_date);
    const routeText = e.route_type ? getCatalogLabel(MASTER_CATALOGS.routeType, e.route_type, '') : '';
    const truckText = e.truck_type ? getCatalogLabel(MASTER_CATALOGS.truckType, e.truck_type, '') : '';
    const nssfNo = getEmpNssfNo(e);
    const searchString = `${e.full_name} ${e.employee_id} ${e.code} ${nssfNo} ${e.tax_name || ''} ${e.tax_tin || ''} ${routeText} ${truckText} ${yearsOfService}`.toLowerCase();

    const m = !q || searchString.includes(q);
    const matchStatus = !st || e.status === st;
    const matchDept = !deptId || e.department_id === deptId;
    const matchBranch = !branchId || e.branch_id === branchId;
    const matchRoute = !routeF || e.route_type === routeF;
    const matchTruck = !truckF || e.truck_type === truckF;

    const empHasNssf = hasEmpNssf(e);
    const matchNssf = !nssfF || (nssfF === 'has' ? empHasNssf : !empHasNssf);

    const empHasTax = hasEmpTax(e);
    const matchTax = !taxF || (taxF === 'has' ? empHasTax : !empHasTax);

    let matchYear = true;
    if (yearF && e.hire_date) {
      const years = getServiceDuration(e.hire_date).years;
      if (yearF === 'less_1') matchYear = years < 1;
      else if (yearF === '1_3') matchYear = years >= 1 && years <= 3;
      else if (yearF === '3_6') matchYear = years > 3 && years <= 6;
      else if (yearF === '6_10') matchYear = years > 6 && years <= 10;
      else if (yearF === '10_15') matchYear = years > 10 && years <= 15;
      else if (yearF === 'over_15') matchYear = years > 15;
    }

    const isResignedOrTerminated = e.status === 'resigned' || e.status === 'terminated';
    const showResigned = q.includes('resigned') || q.includes('terminated') || st === 'resigned' || st === 'terminated';
    if (isResignedOrTerminated && !showResigned) return false;

    return m && matchStatus && matchDept && matchBranch && matchNssf && matchTax && matchRoute && matchTruck && matchYear;
  });
}

function filterEmployees() {
  const list = getFilteredEmployeesList();
  list.sort((a, b) => getDeptName(a.department_id).toLowerCase().localeCompare(getDeptName(b.department_id).toLowerCase()));

  const total = list.length;
  const totalPages = Math.max(1, Math.ceil(total / empLimit));
  if (empPage > totalPages) empPage = totalPages;
  const start = (empPage - 1) * empLimit;
  const paginated = list.slice(start, start + empLimit);

  document.getElementById('empTableBody').innerHTML = paginated.map(e => {
    const svc = getServiceDuration(e.hire_date);
    const routeLabel = e.route_type ? ('🛣️ ' + escapeHtml(getCatalogLabel(MASTER_CATALOGS.routeType, e.route_type))) : '-';
    const truckLabel = e.truck_type ? ('🚚 ' + escapeHtml(getCatalogLabel(MASTER_CATALOGS.truckType, e.truck_type))) : '';
    const empNssf = hasEmpNssf(e);
    const nssfNo = getEmpNssfNo(e);
    const empTax = hasEmpTax(e);
    return `
    <tr class="border-b table-row hover:bg-slate-50">
      <td class="p-3">
        ${e.photo ? `<img src="${e.photo}" class="w-10 h-10 rounded-full object-cover" loading="lazy">` : `<div class="avatar-circle w-10 h-10 text-sm">${escapeHtml(e.full_name.charAt(0))}</div>`}
      </td>
      <td class="p-3 font-mono text-xs text-green-600">${escapeHtml(e.employee_id || '-')}</td>
      <td class="p-3 font-mono text-xs text-blue-600">${escapeHtml(e.code)}</td>
      <td class="p-3">
        <div class="font-medium cursor-pointer hover:text-blue-600" onclick="viewEmpProfile(${e.id})">${escapeHtml(e.full_name)}</div>
        <div class="text-xs text-slate-500">${escapeHtml(e.email)}</div>
      </td>
      <td class="p-3">${escapeHtml(getDeptName(e.department_id))}</td>
      <td class="p-3">${escapeHtml(getPosName(e.position_id))}</td>
      <td class="p-3 text-xs leading-5">
        <div class="${empNssf ? 'text-cyan-700 font-semibold' : 'text-slate-400'}">
          ប.ស.ស: ${empNssf ? (escapeHtml(nssfNo) || 'មាន') : 'គ្មាន'}
        </div>
        <div class="${empTax ? 'text-amber-700 font-semibold' : 'text-slate-400'}">
          ពន្ធ: ${empTax ? escapeHtml(e.tax_name || e.tax_tin || 'ប្រកាសពន្ធ') : 'មិនទាន់ប្រកាស'}
        </div>
      </td>
      <td class="p-3 text-xs">${routeLabel}${truckLabel ? '<br>' + truckLabel : ''}</td>
      <td class="p-3 text-xs font-medium ${svc.years >= 1 ? 'text-blue-600' : 'text-slate-500'}">${calculateYearsOfService(e.hire_date)}</td>
      <td class="p-3">${statusBadge(e.status)}</td>
      <td class="p-3 text-center">${renderDocBadges(e.documents, e.id)}</td>
      <td class="p-3 text-right whitespace-nowrap">
        <button onclick="viewEmpProfile(${e.id})" class="text-blue-600 hover:bg-blue-50 px-2 py-1 rounded text-xs" title="${t('view')}">👁</button>
        <button onclick="printEmployeeContract(${e.id})" class="text-green-600 hover:bg-green-50 px-2 py-1 rounded text-xs" title="${t('contracts')}">📄</button>
        ${canEdit() ? `<button onclick="openEmpForm(${e.id})" class="text-amber-600 hover:bg-amber-50 px-2 py-1 rounded text-xs" title="${t('edit')}">✏️</button>` : ''}
        ${canDelete() ? `<button onclick="deleteEmp(${e.id})" class="text-red-600 hover:bg-red-50 px-2 py-1 rounded text-xs" title="${t('delete')}">🗑</button>` : ''}
      </td>
    </tr>`;
  }).join('') || `<tr><td colspan="12" class="text-center p-8 text-slate-400">${t('empNoData')}</td></tr>`;

  let pag = `<div class="text-sm text-slate-500">${t('empShowing')} ` + (total ? start + 1 : 0) + '-' + Math.min(start + empLimit, total) + ' ' + t('empOf') + ' ' + total + '</div><div class="pagination">';
  pag += `<button onclick="empPage=1;filterEmployees()" ${empPage === 1 ? 'disabled' : ''}>«</button>`;
  pag += `<button onclick="empPage=${empPage - 1};filterEmployees()" ${empPage === 1 ? 'disabled' : ''}>‹</button>`;
  for (let i = 1; i <= totalPages; i++) {
    if (i === 1 || i === totalPages || Math.abs(i - empPage) <= 1) {
      pag += `<button onclick="empPage=${i};filterEmployees()" class="${empPage === i ? 'active' : ''}">${i}</button>`;
    } else if (i === empPage - 2 || i === empPage + 2) {
      pag += `<span>...</span>`;
    }
  }
  pag += `<button onclick="empPage=${empPage + 1};filterEmployees()" ${empPage === totalPages ? 'disabled' : ''}>›</button>`;
  pag += `<button onclick="empPage=${totalPages};filterEmployees()" ${empPage === totalPages ? 'disabled' : ''}>»</button>`;
  pag += '</div>';
  document.getElementById('empPagination').innerHTML = pag;
}
// =====================================================
// ✅ EXPORT EMPLOYEES REPORT - EXCEL (តាម Filter)
// =====================================================
function exportEmployeesReportExcel() {
  const _hasNssf = e => Boolean(
    e.has_nssf || (e.nssf_no && String(e.nssf_no).trim()) ||
    (e.insurances || []).some(i => String(i.type || '').toUpperCase().includes('NSSF') || String(i.type || '').includes('ប.ស.ស'))
  );
  const _getNssfNo = e => {
    if (e.nssf_no && String(e.nssf_no).trim()) return String(e.nssf_no).trim();
    const ins = (e.insurances || []).find(i => String(i.type || '').toUpperCase().includes('NSSF') || String(i.type || '').includes('ប.ស.ស'));
    return ins?.card_no || '';
  };
  const _hasTax = e => Boolean(e.tax_declared || (e.tax_name && String(e.tax_name).trim()) || (e.tax_tin && String(e.tax_tin).trim()));

  const q = (document.getElementById('empSearch')?.value || '').toLowerCase();
  const st = document.getElementById('empStatusF')?.value || '';
  const deptId = +document.getElementById('empDeptF')?.value || null;
  const branchId = +document.getElementById('empBranchF')?.value || null;
  const nssfF = document.getElementById('empNssfF')?.value || '';
  const taxF = document.getElementById('empTaxF')?.value || '';
  const routeF = document.getElementById('empRouteF')?.value || '';
  const truckF = document.getElementById('empTruckF')?.value || '';
  const yearF = document.getElementById('empYearF')?.value || '';

  const list = DB.employees.filter(e => {
    const yearsOfService = calculateYearsOfService(e.hire_date);
    const routeText = e.route_type ? getCatalogLabel(MASTER_CATALOGS.routeType, e.route_type, '') : '';
    const truckText = e.truck_type ? getCatalogLabel(MASTER_CATALOGS.truckType, e.truck_type, '') : '';
    const nssfNo = _getNssfNo(e);
    const searchString = `${e.full_name} ${e.employee_id} ${e.code} ${nssfNo} ${e.tax_name || ''} ${e.tax_tin || ''} ${routeText} ${truckText} ${yearsOfService}`.toLowerCase();

    const m = !q || searchString.includes(q);
    const matchStatus = !st || e.status === st;
    const matchDept = !deptId || e.department_id === deptId;
    const matchBranch = !branchId || e.branch_id === branchId;
    const matchRoute = !routeF || e.route_type === routeF;
    const matchTruck = !truckF || e.truck_type === truckF;
    const matchNssf = !nssfF || (nssfF === 'has' ? _hasNssf(e) : !_hasNssf(e));
    const matchTax = !taxF || (taxF === 'has' ? _hasTax(e) : !_hasTax(e));

    let matchYear = true;
    if (yearF && e.hire_date) {
      const years = getServiceDuration(e.hire_date).years;
      if (yearF === 'less_1') matchYear = years < 1;
      else if (yearF === '1_3') matchYear = years >= 1 && years <= 3;
      else if (yearF === '3_6') matchYear = years > 3 && years <= 6;
      else if (yearF === '6_10') matchYear = years > 6 && years <= 10;
      else if (yearF === '10_15') matchYear = years > 10 && years <= 15;
      else if (yearF === 'over_15') matchYear = years > 15;
    }

    const isResignedOrTerminated = e.status === 'resigned' || e.status === 'terminated';
    const showResigned = q.includes('resigned') || q.includes('terminated') || st === 'resigned' || st === 'terminated';
    if (isResignedOrTerminated && !showResigned) return false;

    return m && matchStatus && matchDept && matchBranch && matchNssf && matchTax && matchRoute && matchTruck && matchYear;
  });

  if (!list.length) {
    toast('❌ ' + t('empNoData'), 'error');
    return;
  }

  const isKm = currentLang === 'km';
  const headerRow = isKm ? [
    'ល.រ', 'អត្តលេខ', 'ឈ្មោះខ្មែរ', 'ឈ្មោះឡាតាំង', 'ភេទ', 'ថ្ងៃខែឆ្នាំកំណើត', 'សញ្ជាតិ', 'ស្ថានភាពគ្រួសារ',
    'អត្តសញ្ញាណប័ណ្ណ', 'ថ្ងៃផុតកំណត់អ.ប័ណ្ណ', 'ស្ថានភាពអ.ប័ណ្ណ', 'ប័ណ្ណបើកបរ', 'ថ្ងៃផុតកំណត់ប័ណ្ណបើកបរ', 'ស្ថានភាពប័ណ្ណបើកបរ',
    'ទូរស័ព្ទ ១', 'ទូរស័ព្ទ ២', 'អ៊ីមែល', 'អាសយដ្ឋាន',
    'ឈ្មោះអ្នកបន្ទាន់', 'ត្រូវជាមួយ', 'ទូរស័ព្ទបន្ទាន់', 'ចំនួនកូនប្រុស', 'ចំនួនកូនស្រី',
    'ការសិក្សា', 'ជំនាញ',
    'សាខា', 'ផ្នែក', 'មុខតំណែង', 'កម្រិត', 'ថ្ងៃចូលបម្រើការងារ', 'អាយុកាលការងារ', 'ស្ថានភាព',
    'ប្រាក់ខែគោល', 'ប្រភេទផ្លូវ', 'ប្រភេទឡាន',
    'មាន ប.ស.ស', 'លេខ ប.ស.ស', 'ប្រកាសពន្ធ', 'ឈ្មោះប្រកាសពន្ធ', 'លេខពន្ធ (TIN)',
    'ធានារ៉ាប់រង', 'ប្រវត្តិការងារ'
  ] : [
    'No.', 'Employee ID', 'KH Name', 'EN Name', 'Gender', 'DOB', 'Nationality', 'Marital Status',
    'National ID', 'ID Expiry', 'ID Status', 'Driving License', 'License Expiry', 'License Status',
    'Phone 1', 'Phone 2', 'Email', 'Address',
    'Emergency Name', 'Relationship', 'Emergency Phone', 'Sons', 'Daughters',
    'Education', 'Skills',
    'Branch', 'Department', 'Position', 'Grade', 'Hire Date', 'Tenure', 'Status',
    'Base Salary', 'Route Type', 'Truck Type',
    'Has NSSF', 'NSSF No.', 'Tax Declared', 'Tax Name', 'TIN',
    'Insurance', 'Employment History'
  ];

  const dataRows = list.map((e, idx) => {
    const eduStr = (e.education || []).map(ed => `${getCatalogLabel(MASTER_CATALOGS.educationLevel, ed.level, ed.level || '')} ${ed.degree || ''} (${ed.school || ''})`.trim()).join(', ');
    const skillStr = (e.skills || []).join(', ');
    const insStr = (e.insurances || []).map(ins => `${ins.type} (${ins.card_no || ''})`).join(', ');
    const histStr = (e.employment_history || []).map(h => `${h.position} @ ${h.company}`).join(', ');
    const branchObj = DB.branches.find(b => b.id === e.branch_id);

    return [
      String(idx + 1).padStart(2, '0'),
      e.employee_id || e.code || '',
      e.first_name || '',
      e.last_name || '',
      getCatalogLabel(MASTER_CATALOGS.gender, e.gender, e.gender || ''),
      e.date_of_birth || '',
      e.nationality || 'Khmer',
      getCatalogLabel(MASTER_CATALOGS.maritalStatus, e.marital_status, e.marital_status || ''),
      e.national_id || '',
      e.national_id_expiry || '',
      getCatalogLabel(MASTER_CATALOGS.idStatus, e.national_id_status, e.national_id_status || ''),
      e.driving_license_no || '',
      e.driving_license_expiry || '',
      getCatalogLabel(MASTER_CATALOGS.licenseStatus, e.driving_license_status, e.driving_license_status || ''),
      e.phone || '',
      e.phone2 || '',
      e.email || '',
      e.current_address || '',
      e.emergency_name || '',
      getCatalogLabel(MASTER_CATALOGS.relationship, e.emergency_relationship, e.emergency_relationship || ''),
      e.emergency_phone || '',
      e.children_son || 0,
      e.children_daughter || 0,
      eduStr,
      skillStr,
      branchObj ? locName(branchObj) : '',
      getDeptName(e.department_id),
      getPosName(e.position_id),
      getGradeName(e.grade_id),
      e.hire_date || '',
      calculateYearsOfService(e.hire_date),
      getCatalogLabel(MASTER_CATALOGS.empStatus, e.status, e.status || ''),
      parseFloat(e.base_salary || 0).toFixed(2),
      e.route_type ? getCatalogLabel(MASTER_CATALOGS.routeType, e.route_type, '-') : '-',
      e.truck_type ? getCatalogLabel(MASTER_CATALOGS.truckType, e.truck_type, '-') : '-',
      _hasNssf(e) ? 'មាន' : 'គ្មាន',
      _getNssfNo(e) || '',
      _hasTax(e) ? 'ប្រកាសពន្ធរួច' : 'មិនទាន់',
      e.tax_name || '',
      e.tax_tin || '',
      insStr,
      histStr
    ];
  });

  const wsData = [
    [DB.settings.companyName || 'ក្រុមហ៊ុន សុកន ត្រេនស្ព័ត ឯ.ក'],
    [DB.settings.companyNameEn || 'SOKAN TRANSPORT PTE., LTD.'],
    [isKm ? 'បញ្ជីឈ្មោះបុគ្គលិក (ព័ត៌មានពេញលេញ)' : 'Employee Master Full Directory Report'],
    [isKm ? `គិតត្រឹមថ្ងៃទី ${new Date().getDate()} ខែ ${new Date().getMonth()+1} ឆ្នាំ ${new Date().getFullYear()}` : `As of ${new Date().toLocaleDateString('en-GB')}`],
    [],
    headerRow,
    ...dataRows
  ];

  const ws = XLSX.utils.aoa_to_sheet(wsData);
  ws['!cols'] = [
    { wch: 5 }, { wch: 12 }, { wch: 15 }, { wch: 15 }, { wch: 8 }, { wch: 14 }, { wch: 10 }, { wch: 14 },
    { wch: 15 }, { wch: 15 }, { wch: 14 }, { wch: 15 }, { wch: 15 }, { wch: 14 },
    { wch: 15 }, { wch: 15 }, { wch: 25 }, { wch: 30 }, { wch: 20 }, { wch: 15 }, { wch: 15 },
    { wch: 10 }, { wch: 10 }, { wch: 40 }, { wch: 30 }, { wch: 22 }, { wch: 30 }, { wch: 30 },
    { wch: 10 }, { wch: 15 }, { wch: 18 }, { wch: 14 }, { wch: 12 }, { wch: 16 }, { wch: 16 },
    { wch: 12 }, { wch: 16 }, { wch: 15 }, { wch: 22 }, { wch: 16 },
    { wch: 30 }, { wch: 40 }
  ];

  ws['!merges'] = [
    { s: { r: 0, c: 0 }, e: { r: 0, c: 41 } },
    { s: { r: 1, c: 0 }, e: { r: 1, c: 41 } },
    { s: { r: 2, c: 0 }, e: { r: 2, c: 41 } },
    { s: { r: 3, c: 0 }, e: { r: 3, c: 41 } }
  ];

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Employee Master');
  XLSX.writeFile(wb, `Employee_Full_Report_${new Date().toISOString().split('T')[0]}.xlsx`);
  toast('📊 ' + t('excelBtn'));
}

function deleteEmp(id) {
  if (!canDelete()) {
    toast('❌ ' + t('noPermission'), 'error');
    return;
  }
  const emp = DB.employees.find(e => e.id === id);
  if (!emp) return;
  if (emp.id === 1) return toast(currentLang === 'km' ? '❌ មិនអាចលុប Super Admin' : '❌ Cannot delete Super Admin', 'error');
  if (!confirm(`${t('delete')} "${emp.full_name}"?`)) return;
  DB.employees = DB.employees.filter(e => e.id !== id);
  logAudit(currentUser.id, 'DELETE_EMPLOYEE', 'employee', id, `Deleted ${emp.full_name}`);
  saveDB(); filterEmployees(); toast('🗑️ ' + t('deletedMsg'));
}

function openEmpForm(id) {
  const emp = id ? DB.employees.find(e => e.id === id) : { insurances: [] };
  const isKm = currentLang === 'km';
  document.getElementById('modalContainer').classList.add('modal-xl');
  document.getElementById('modalContainer').classList.remove('modal-lg', 'modal-md');
  document.getElementById('modalTitle').textContent = id ? `✏️ ${t('edit')}: ${emp.full_name}` : t('empNewTitle');

  document.getElementById('modalBody').innerHTML = `
    <div class="flex gap-2 border-b mb-4 overflow-x-auto">
      <button type="button" class="tab-btn active" onclick="switchTab(event, 'tab-personal')">👤 ${t('empTabBasic')}</button>
      <button type="button" class="tab-btn" onclick="switchTab(event, 'tab-contact')">📞 ${t('empTabContact')}</button>
      <button type="button" class="tab-btn" onclick="switchTab(event, 'tab-family')">👨‍👩‍👧 ${isKm ? 'គ្រួសារ' : 'Family'}</button>
      <button type="button" class="tab-btn" onclick="switchTab(event, 'tab-education')">🎓 ${t('empEducation')}</button>
      <button type="button" class="tab-btn" onclick="switchTab(event, 'tab-skills')">🎯 ${t('empSkills')}</button>
      <button type="button" class="tab-btn" onclick="switchTab(event, 'tab-employment')">💼 ${t('empTabWork')}</button>
      <button type="button" class="tab-btn" onclick="switchTab(event, 'tab-insurance')">🛡️ ${isKm ? 'ធានារ៉ាប់រង' : 'Insurance'}</button>
      <button type="button" class="tab-btn" onclick="switchTab(event, 'tab-history')">📜 ${t('empHistory')}</button>
      <button type="button" class="tab-btn" onclick="switchTab(event, 'tab-documents')">📎 ${t('empTabDocs')}</button>
    </div>

    <form id="empForm" onsubmit="saveEmpForm(event, ${id || 'null'})">
      <div id="tab-personal" class="tab-content">
        <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div class="md:col-span-3 flex items-center gap-4 p-4 bg-slate-50 rounded-lg">
            <div id="photoPreview" class="w-24 h-24 rounded-full bg-blue-100 flex items-center justify-center text-3xl overflow-hidden">${emp.photo ? `<img src="${emp.photo}" class="w-24 h-24 rounded-full object-cover">` : '📷'}</div>
            <div>
              <label class="btn btn-secondary cursor-pointer">📸 ${isKm ? 'ផ្ទុករូបភាព' : 'Upload Photo'}<input type="file" id="f_photo" accept="image/*" class="hidden" onchange="previewPhoto(this)"></label>
              <p class="text-xs text-slate-500 mt-2">JPG, PNG · Max 2MB</p>
            </div>
          </div>
          <div><label class="text-sm font-medium">${t('empID')}</label><input id="f_employee_id" class="input" value="${escapeHtml(emp.employee_id || '')}" placeholder="HR-001, IT-002..."></div>
          <div><label class="text-sm font-medium">${isKm ? 'ឈ្មោះខ្មែរ (KH Name)' : 'Khmer Name'} <span class="text-red-500">*</span></label><input id="f_fn" class="input" value="${escapeHtml(emp.first_name || '')}" required></div>
          <div><label class="text-sm font-medium">${isKm ? 'ឈ្មោះឡាតាំង (EN Name)' : 'English Name'} <span class="text-red-500">*</span></label><input id="f_ln" class="input" value="${escapeHtml(emp.last_name || '')}" required></div>
          <div><label class="text-sm font-medium">${t('empGender')}</label>
            <select id="f_gender" class="input">${renderCatalogOptions(MASTER_CATALOGS.gender, emp.gender || 'M')}</select>
          </div>
          <div><label class="text-sm font-medium">${t('empDOB')}</label><input id="f_dob" type="date" class="input" value="${emp.date_of_birth || ''}"></div>
          <div><label class="text-sm font-medium">${isKm ? 'សញ្ជាតិ' : 'Nationality'}</label><input id="f_nation" class="input" value="${escapeHtml(emp.nationality || 'Khmer')}"></div>
          <div><label class="text-sm font-medium">${t('empMaritalStatus')}</label>
            <select id="f_marital" class="input">${renderCatalogOptions(MASTER_CATALOGS.maritalStatus, emp.marital_status || 'single')}</select>
          </div>
        </div>

        <h4 class="font-bold text-slate-700 mt-6 mb-3">${isKm ? 'ព័ត៌មានអត្តសញ្ញាណប័ណ្ណ និងប័ណ្ណបើកបរ' : 'Identification & License'}</h4>
        <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div><label class="text-sm font-medium">${t('empNationalId')}</label><input id="f_nid" class="input" value="${escapeHtml(emp.national_id || '')}"></div>
          <div><label class="text-sm font-medium">${t('empIdExpiry')}</label><input id="f_nid_exp" type="date" class="input" value="${emp.national_id_expiry || ''}"></div>
          <div><label class="text-sm font-medium">${t('empIdStatus')}</label>
            <select id="f_nid_status" class="input">${renderCatalogOptions(MASTER_CATALOGS.idStatus, emp.national_id_status || 'valid')}</select>
          </div>
          <div><label class="text-sm font-medium">${t('empLicenseNo')}</label><input id="f_dl_no" class="input" value="${escapeHtml(emp.driving_license_no || '')}" placeholder="DL-123456"></div>
          <div><label class="text-sm font-medium">${t('empLicenseExpiry')}</label><input id="f_dl_exp" type="date" class="input" value="${emp.driving_license_expiry || ''}"></div>
          <div><label class="text-sm font-medium">${t('empLicenseStatus')}</label>
            <select id="f_dl_status" class="input">${renderCatalogOptions(MASTER_CATALOGS.licenseStatus, emp.driving_license_status || 'none')}</select>
          </div>
        </div>
      </div>

      <div id="tab-contact" class="tab-content hidden">
        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div><label class="text-sm font-medium">${t('phone')} 1 <span class="text-red-500">*</span></label><input id="f_phone" class="input" value="${escapeHtml(emp.phone || '')}" required></div>
          <div><label class="text-sm font-medium">${t('phone')} 2</label><input id="f_phone2" class="input" value="${escapeHtml(emp.phone2 || '')}"></div>
          <div><label class="text-sm font-medium">${t('email')}</label><input id="f_email" type="email" class="input" value="${escapeHtml(emp.email || '')}"></div>
          <!-- ផ្នែកអាសយដ្ឋានកម្ពុជា ជ្រើសរើសតាមលំដាប់ + កូដប្រៃសណីយ៍ស្វ័យប្រវត្តិ -->
<div class="p-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 space-y-3">
  <div class="flex items-center justify-between border-b border-slate-200 dark:border-slate-700 pb-2">
    <span class="font-bold text-sm text-slate-800 dark:text-slate-100">
      📍 អាសយដ្ឋានបច្ចុប្បន្ន (ខេត្ត → ស្រុក → ឃុំ → ភូមិ)
    </span>
    <button type="button" onclick="resetAddressPicker()" class="text-xs text-blue-600 hover:underline">
      សម្អាតអាសយដ្ឋាន
    </button>
  </div>

  <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
    <div>
      <label class="block text-xs font-semibold mb-1">១. ខេត្ត / រាជធានី</label>
      <select id="addrProvince" onchange="loadDistricts()" class="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900">
        <option value="">-- ជ្រើសរើសខេត្ត --</option>
      </select>
    </div>

    <div>
      <label class="block text-xs font-semibold mb-1">២. ស្រុក / ខណ្ឌ</label>
      <select id="addrDistrict" onchange="loadCommunes()" disabled class="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 disabled:opacity-50">
        <option value="">-- ជ្រើសរើសស្រុក/ខណ្ឌ --</option>
      </select>
    </div>

    <div>
      <label class="block text-xs font-semibold mb-1">៣. ឃុំ / សង្កាត់</label>
      <select id="addrCommune" onchange="loadVillages()" disabled class="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 disabled:opacity-50">
        <option value="">-- ជ្រើសរើសឃុំ/សង្កាត់ --</option>
      </select>
    </div>

    <div>
      <label class="block text-xs font-semibold mb-1">៤. ភូមិ</label>
      <select id="addrVillage" onchange="updateFullAddress()" disabled class="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 disabled:opacity-50">
        <option value="">-- ជ្រើសរើសភូមិ --</option>
      </select>
    </div>
  </div>

  <div class="grid grid-cols-1 md:grid-cols-3 gap-3">
    <div class="md:col-span-2">
      <label class="block text-xs font-semibold mb-1">៥. ផ្លូវលេខ ឬ ផ្ទះលេខ (វាយបញ្ចូលដោយដៃបើមាន)</label>
      <input type="text" id="addrStreet" oninput="updateFullAddress()" placeholder="ឧ. ផ្ទះលេខ 24 ផ្លូវលេខ 271 (ទុកទទេបើគ្មាន)" class="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900" />
    </div>
    <div>
      <label class="block text-xs font-semibold mb-1">៦. កូដប្រៃសណីយ៍ (ស្វ័យប្រវត្តិ)</label>
      <input type="text" id="f_postal_code" placeholder="000000" class="w-full px-3 py-2 text-sm font-mono font-bold rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900" />
    </div>
  </div>

  <div>
    <label class="block text-xs font-semibold mb-1">លទ្ធផលអាសយដ្ឋានពេញលេញ (អាចកែសម្រួលដោយដៃបាន)</label>
    <textarea id="f_addr" rows="2" placeholder="ឧ. ភូមិព្រៃរំដេង ឃុំព្រៃរំដេង ស្រុកគិរីវង់ ខេត្តតាកែវ" class="w-full px-3 py-2 text-sm font-medium rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900"></textarea>
  </div>
</div>
        </div>
        <h4 class="font-bold text-slate-700 mt-6 mb-3">🚨 ${t('empTabEmergency')}</h4>
        <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div><label class="text-sm font-medium">${t('empEmergencyName')} <span class="text-red-500">*</span></label><input id="f_emg_name" class="input" value="${escapeHtml(emp.emergency_name || '')}"></div>
          <div><label class="text-sm font-medium">${t('empEmergencyRel')}</label>
            <select id="f_emg_rel" class="input">${renderCatalogOptions(MASTER_CATALOGS.relationship, emp.emergency_relationship || 'Father')}</select>
          </div>
          <div><label class="text-sm font-medium">${t('empEmergencyPhone')} <span class="text-red-500">*</span></label><input id="f_emg_phone" class="input" value="${escapeHtml(emp.emergency_phone || '')}" required></div>
        </div>
      </div>

      <div id="tab-family" class="tab-content hidden">
        <h4 class="font-bold text-slate-700 mb-3">👨‍👩‍👧‍👦 ${isKm ? 'ព័ត៌មានគ្រួសារ' : 'Family Information'}</h4>
        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div><label class="text-sm font-medium">${t('empSons')}</label><input id="f_son" type="number" class="input" value="${emp.children_son || 0}" min="0"></div>
          <div><label class="text-sm font-medium">${t('empDaughters')}</label><input id="f_daughter" type="number" class="input" value="${emp.children_daughter || 0}" min="0"></div>
        </div>
      </div>

      <div id="tab-education" class="tab-content hidden">
        <div class="flex justify-between items-center mb-3">
          <h4 class="font-bold text-slate-700">🎓 ${t('empEducation')}</h4>
          <button type="button" onclick="addEducation()" class="btn btn-secondary btn-sm">+ ${t('add')}</button>
        </div>
        <div id="educationList" class="space-y-3"></div>
      </div>

      <div id="tab-skills" class="tab-content hidden">
        <h4 class="font-bold text-slate-700 mb-3">🎯 ${t('empSkills')}</h4>
        <input id="skillInput" class="input" placeholder="${isKm ? 'វាយជំនាញ រួចចុច Enter...' : 'Type skill and press Enter...'}" onkeypress="handleSkillInput(event)">
        <div id="skillsList" class="mt-4 p-4 bg-slate-50 rounded-lg min-h-20"></div>
      </div>

      <div id="tab-employment" class="tab-content hidden">
        <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label class="text-sm font-medium">${t('empBranch')}</label>
            <div class="flex gap-1">
              <select id="f_branch" class="input">${DB.branches.map(b => `<option value="${b.id}" ${emp.branch_id===b.id?'selected':''}>${escapeHtml(locName(b))}</option>`).join('')}</select>
              <button type="button" onclick="quickAddOrg('branch')" class="btn btn-primary btn-sm" title="${t('add')}">+</button>
            </div>
          </div>
          <div>
            <label class="text-sm font-medium">${t('department')}</label>
            <div class="flex gap-1">
              <select id="f_dept" class="input">
                <option value="">${t('none')}</option>
                ${DB.departments.map(d => `<option value="${d.id}" ${emp.department_id===d.id?'selected':''}>${escapeHtml(locName(d))}</option>`).join('')}
              </select>
              <button type="button" onclick="quickAddOrg('department')" class="btn btn-primary btn-sm" title="${t('add')}">+</button>
            </div>
          </div>
          <div>
            <label class="text-sm font-medium">${t('position')}</label>
            <div class="flex gap-1">
              <select id="f_pos" class="input">${DB.positions.map(p => `<option value="${p.id}" ${emp.position_id===p.id?'selected':''}>${escapeHtml(locTitle(p))}</option>`).join('')}</select>
              <button type="button" onclick="quickAddOrg('position')" class="btn btn-primary btn-sm" title="${t('add')}">+</button>
            </div>
          </div>
          <div><label class="text-sm font-medium">${t('empGrade')}</label>
            <select id="f_grade" class="input">${DB.jobGrades.map(g => `<option value="${g.id}" ${emp.grade_id===g.id?'selected':''}>${escapeHtml(g.code)} - ${escapeHtml(locName(g))}</option>`).join('')}</select>
          </div>
          <div><label class="text-sm font-medium">${t('empHireDate')}</label><input id="f_hire" type="date" class="input" value="${emp.hire_date || new Date().toISOString().split('T')[0]}"></div>
          <div><label class="text-sm font-medium">${t('status')}</label>
            <select id="f_status" class="input">${renderCatalogOptions(MASTER_CATALOGS.empStatus, emp.status || 'active')}</select>
          </div>
          <div><label class="text-sm font-medium">${t('payBase')} ($)</label><input id="f_salary" type="number" class="input" value="${emp.base_salary || 0}"></div>
          <div>
            <label class="text-sm font-medium">${t('empRouteType')}</label>
            <select id="f_route_type" class="input">${renderCatalogOptions(MASTER_CATALOGS.routeType, emp.route_type || '', false, t('selectPrompt'))}</select>
          </div>
          <div>
            <label class="text-sm font-medium">${t('empTruckType')}</label>
            <select id="f_truck_type" class="input">${renderCatalogOptions(MASTER_CATALOGS.truckType, emp.truck_type || '', false, t('selectPrompt'))}</select>
          </div>
        </div>
      </div>
      <div class="col-span-full mt-2 p-3 bg-slate-50 border rounded-lg">
            <div class="font-bold text-sm text-slate-700 mb-3">🧾 ប.ស.ស (NSSF) និង បុគ្គលិកប្រកាសពន្ធ (Tax Declaration)</div>
            <div class="grid grid-cols-1 md:grid-cols-3 gap-3">
              <label class="flex items-center gap-2 text-sm font-medium cursor-pointer">
                <input id="f_has_nssf" type="checkbox" ${emp.has_nssf || emp.nssf_no ? 'checked' : ''}>
                មាន ប.ស.ស (NSSF)
              </label>
              <div>
                <label class="text-xs font-medium">លេខ ប.ស.ស (NSSF No.)</label>
                <input id="f_nssf_no" type="text" class="input" placeholder="ឧ. NSSF-001234" value="${escapeHtml(emp.nssf_no || '')}" oninput="if(this.value.trim())document.getElementById('f_has_nssf').checked=true">
              </div>
              <div>
                <label class="text-xs font-medium">ថ្ងៃចុះឈ្មោះ ប.ស.ស</label>
                <input id="f_nssf_date" type="date" class="input" value="${emp.nssf_date || ''}">
              </div>

              <label class="flex items-center gap-2 text-sm font-medium cursor-pointer">
                <input id="f_tax_declared" type="checkbox" ${emp.tax_declared || emp.tax_name || emp.tax_tin ? 'checked' : ''}>
                បុគ្គលិកប្រកាសពន្ធ (Tax Declared)
              </label>
              <div>
                <label class="text-xs font-medium">ឈ្មោះប្រកាសពន្ធ</label>
                <input id="f_tax_name" type="text" class="input" placeholder="ឈ្មោះក្នុងបញ្ជីពន្ធដារ" value="${escapeHtml(emp.tax_name || '')}" oninput="if(this.value.trim())document.getElementById('f_tax_declared').checked=true">
              </div>
              <div>
                <label class="text-xs font-medium">លេខពន្ធដារ (TIN / Tax ID)</label>
                <input id="f_tax_tin" type="text" class="input" placeholder="ឧ. K001-123456" value="${escapeHtml(emp.tax_tin || '')}" oninput="if(this.value.trim())document.getElementById('f_tax_declared').checked=true">
              </div>

              <div>
                <label class="text-xs font-medium">ថ្ងៃចុះឈ្មោះប្រកាសពន្ធ</label>
                <input id="f_tax_date" type="date" class="input" value="${emp.tax_date || ''}">
              </div>
              <label class="flex items-center gap-2 text-sm font-medium cursor-pointer pt-5">
                <input id="f_tax_spouse" type="checkbox" ${emp.tax_spouse ? 'checked' : ''}>
                ប្ដី/ប្រពន្ធក្នុងបន្ទុក (-150,000៛)
              </label>
              <div>
                <label class="text-xs font-medium">ចំនួនកូនក្នុងបន្ទុក (-150,000៛/ម្នាក់)</label>
                <input id="f_tax_children" type="number" min="0" class="input" value="${emp.tax_children || 0}">
              </div>
            </div>
          </div>
      <div id="tab-insurance" class="tab-content hidden">
        <div class="flex justify-between items-center mb-3">
          <h4 class="font-bold text-slate-700">🛡️ ${isKm ? 'ធានារ៉ាប់រង និង ប.ស.ស' : 'Insurance & NSSF'}</h4>
          <button type="button" onclick="addInsurance()" class="btn btn-secondary btn-sm">+ ${t('add')}</button>
        </div>
        <div id="insuranceList" class="space-y-3"></div>
      </div>

      <div id="tab-history" class="tab-content hidden">
        <div class="flex justify-between items-center mb-3">
          <h4 class="font-bold text-slate-700">📜 ${t('empHistory')}</h4>
          <button type="button" onclick="addHistory()" class="btn btn-secondary btn-sm">+ ${t('add')}</button>
        </div>
        <div id="historyList" class="space-y-3"></div>
      </div>

      <div id="tab-documents" class="tab-content hidden">
        <div class="flex justify-between items-center mb-3 flex-wrap gap-2">
          <h4 class="font-bold text-slate-700">📎 ${t('empTabDocs')}</h4>
          <div class="flex gap-2">
            <select id="docCategory" class="input" style="width:220px;">
              ${renderCatalogOptions(DOC_CATEGORIES, 'cv', true)}
            </select>
            <label class="btn btn-primary btn-sm cursor-pointer">
              📤 ${t('upload')}
              <input type="file" accept=".pdf,.doc,.docx,.jpg,.jpeg,.png" multiple class="hidden" onchange="handleDocUpload(this)">
            </label>
          </div>
        </div>
        <div class="file-drop" id="fileDropZone" onclick="document.querySelector('#tab-documents input[type=file]').click()" ondragover="event.preventDefault(); this.classList.add('dragover')" ondragleave="this.classList.remove('dragover')" ondrop="handleDocDrop(event)">
          <div class="text-5xl mb-3">📤</div>
          <p class="font-medium text-slate-700">${isKm ? 'ចុច ឬ អូសឯកសារទម្លាក់ទីនេះ' : 'Click or drag & drop files here'}</p>
          <p class="text-xs text-slate-500 mt-2">PDF, Word, JPG, PNG · Max 25MB</p>
        </div>
        <div id="docList" class="mt-4 space-y-2"></div>
      </div>

      <div class="flex justify-end gap-2 mt-6 pt-4 border-t sticky bottom-0 bg-white">
        <button type="button" onclick="closeModal()" class="btn btn-secondary">${t('cancel')}</button>
        <button type="submit" class="btn btn-primary">💾 ${t('save')}</button>
      </div>
    </form>
  `;

  window._tempEdu = [...(emp.education || [])];
  window._tempHist = [...(emp.employment_history || [])];
  window._tempSkills = [...(emp.skills || [])];
  window._tempDocs = [...(emp.documents || [])];
  window._tempPhoto = emp.photo || null;
  window._tempInsurances = [...(emp.insurances || [])];

  renderEduList();
  renderHistList();
  renderSkillList();
  renderDocList();
  renderInsuranceList();
  openModal();
  populateProvinces(emp);
}
// ✅ បើក Form ផ្ទេរផ្នែក
function openBulkTransferModal() {
  const isKm = currentLang === 'km';
  document.getElementById('modalContainer').classList.add('modal-md');
  document.getElementById('modalContainer').classList.remove('modal-xl', 'modal-lg');
  document.getElementById('modalTitle').textContent = t('empBulkTransfer');

  document.getElementById('modalBody').innerHTML = `
    <div class="space-y-4">
      <div class="p-3 bg-blue-50 border border-blue-200 rounded-lg text-sm text-blue-700">
        💡 ${isKm ? 'ជ្រើសរើស <b>ផ្នែកចាស់</b> និង <b>មុខតំណែងចាស់</b> ដើម្បីទាញយកបុគ្គលិកទាំងអស់ដែលមានលក្ខខណ្ឌនោះ រួចជ្រើសរើស <b>ផ្នែកថ្មី</b> ដើម្បីផ្ទេរពួកគាត់ទាំងអស់គ្នាក្នុងពេលតែមួយ។' : 'Select <b>Current Department</b> and <b>Current Position</b> to filter employees, then choose the <b>New Department</b> to transfer them all at once.'}
      </div>

      <div class="grid grid-cols-2 gap-4 bg-slate-50 p-3 rounded-lg border">
        <div>
          <label class="text-sm font-medium">${isKm ? 'ផ្នែកចាស់' : 'From Department'}</label>
          <select id="bulk_from_dept" class="input" onchange="updateBulkPreview()">
            <option value="">-- ${t('all')} --</option>
            ${DB.departments.map(d => `<option value="${d.id}">${escapeHtml(locName(d))}</option>`).join('')}
          </select>
        </div>
        <div>
          <label class="text-sm font-medium">${isKm ? 'មុខតំណែងចាស់' : 'From Position'}</label>
          <select id="bulk_from_pos" class="input" onchange="updateBulkPreview()">
            <option value="">-- ${t('all')} --</option>
            ${DB.positions.map(p => `<option value="${p.id}">${escapeHtml(locTitle(p))}</option>`).join('')}
          </select>
        </div>
      </div>

      <div class="p-3 bg-amber-50 border border-amber-200 rounded-lg">
        <div class="text-sm font-medium text-amber-800">${isKm ? 'បុគ្គលិកដែលនឹងត្រូវផ្ទេរ' : 'Matched Employees'}: <span id="bulk_count" class="font-bold text-lg">0</span> ${isKm ? 'នាក់' : ''}</div>
        <div id="bulk_preview" class="text-xs text-amber-700 mt-1 max-h-20 overflow-y-auto"></div>
      </div>

      <div class="grid grid-cols-2 gap-4 bg-green-50 p-3 rounded-lg border border-green-200">
        <div>
          <label class="text-sm font-medium text-green-800">${isKm ? 'ផ្នែកថ្មី' : 'To Department'} <span class="text-red-500">*</span></label>
          <select id="bulk_new_dept" class="input" required>
            <option value="">${t('selectPrompt')}</option>
            ${DB.departments.map(d => `<option value="${d.id}">${escapeHtml(locName(d))}</option>`).join('')}
          </select>
        </div>
        <div>
          <label class="text-sm font-medium text-green-800">${isKm ? 'មុខតំណែងថ្មី (ជម្រើស)' : 'New Position (Optional)'}</label>
          <select id="bulk_new_pos" class="input">
            <option value="">-- ${isKm ? 'រក្សាមុខតំណែងដើម' : 'Keep Current Position'} --</option>
            ${DB.positions.map(p => `<option value="${p.id}">${escapeHtml(locTitle(p))}</option>`).join('')}
          </select>
        </div>
      </div>
    </div>

    <div class="flex justify-end gap-2 mt-6 pt-4 border-t">
      <button type="button" onclick="closeModal()" class="btn btn-secondary">${t('cancel')}</button>
      <button type="button" onclick="saveBulkTransfer()" class="btn btn-primary">💾 ${t('confirm')}</button>
    </div>
  `;
  openModal();
  updateBulkPreview();
}

function updateBulkPreview() {
  const fromDeptVal = document.getElementById('bulk_from_dept')?.value;
  const fromPosVal = document.getElementById('bulk_from_pos')?.value;
  const fromDept = fromDeptVal ? +fromDeptVal : null;
  const fromPos = fromPosVal ? +fromPosVal : null;

  const matchedEmps = DB.employees.filter(e => {
    if (e.status === 'resigned' || e.status === 'terminated') return false;
    const matchDept = !fromDept || e.department_id === fromDept;
    const matchPos = !fromPos || e.position_id === fromPos;
    return matchDept && matchPos;
  });

  document.getElementById('bulk_count').textContent = matchedEmps.length;
  const previewEl = document.getElementById('bulk_preview');
  if (matchedEmps.length > 0) {
    previewEl.innerHTML = matchedEmps.slice(0, 10).map(e => `<span class="inline-block bg-white border px-1 rounded mr-1 mb-1">${escapeHtml(e.full_name)}</span>`).join('') +
      (matchedEmps.length > 10 ? (currentLang === 'km' ? ' ... និងអ្នកផ្សេងទៀត' : ' ... and more') : '');
  } else {
    previewEl.innerHTML = t('empNoData');
  }
}

function saveBulkTransfer() {
  try {
    const isKm = currentLang === 'km';
    const fromDeptVal = document.getElementById('bulk_from_dept')?.value;
    const fromPosVal = document.getElementById('bulk_from_pos')?.value;
    const newDeptVal = document.getElementById('bulk_new_dept')?.value;
    const newPosVal = document.getElementById('bulk_new_pos')?.value;

    if (!newDeptVal) return toast('❌ ' + t('fillRequired'), 'error');

    const fromDept = fromDeptVal ? +fromDeptVal : null;
    const fromPos = fromPosVal ? +fromPosVal : null;
    const newDeptId = +newDeptVal;
    const newPosId = newPosVal ? +newPosVal : null;

    const empsToTransfer = DB.employees.filter(e => {
      if (e.status === 'resigned' || e.status === 'terminated') return false;
      const matchDept = !fromDept || e.department_id === fromDept;
      const matchPos = !fromPos || e.position_id === fromPos;
      return matchDept && matchPos;
    });

    if (empsToTransfer.length === 0) return toast('❌ ' + t('empNoData'), 'error');

    const msgConfirm = isKm
      ? `តើអ្នកប្រាកដជាចង់ផ្ទេរបុគ្គលិកចំនួន ${empsToTransfer.length} នាក់នេះទៅផ្នែកថ្មីឬ?`
      : `Are you sure you want to transfer ${empsToTransfer.length} employees to the new department?`;
    if (!confirm(msgConfirm)) return;

    empsToTransfer.forEach(emp => {
      emp.department_id = newDeptId;
      if (newPosId) emp.position_id = newPosId;
    });

    logAudit(currentUser.id, 'BULK_TRANSFER_DEPT', 'employee', null, `Transferred ${empsToTransfer.length} employees`);
    saveDB();
    closeModal();
    setTimeout(() => {
      filterEmployees();
      toast(isKm ? `✅ ផ្ទេរបុគ្គលិកចំនួន ${empsToTransfer.length} នាក់ដោយជោគជ័យ` : `✅ Successfully transferred ${empsToTransfer.length} employees`);
    }, 300);
  } catch (error) {
    console.error("Error transferring:", error);
    toast('❌ Error: ' + error.message, 'error');
  }
}

function switchTab(e, tabId) {
  document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
  e.target.classList.add('active');
  document.querySelectorAll('.tab-content').forEach(c => c.classList.add('hidden'));
  document.getElementById(tabId).classList.remove('hidden');
}

function quickAddOrg(type) {
  const labels = {
    branch: t('empBranch'),
    department: t('department'),
    position: t('position')
  };
  const name = prompt(`${t('name')} (${labels[type]}):`);
  if (!name) return;
  const code = prompt(`${t('code')} (${type}):`, name.substring(0, 3).toUpperCase());
  if (!code) return;

  if (type === 'branch') {
    DB.branches.push({ id: DB.nextId.branch++, company_id: 1, code, name, name_km: name, name_en: name, status: 'active' });
  } else if (type === 'department') {
    DB.departments.push({ id: DB.nextId.dept++, company_id: 1, branch_id: 1, code, name, name_km: name, name_en: name, manager_id: null, status: 'active' });
  } else if (type === 'position') {
    DB.positions.push({ id: DB.nextId.pos++, code, title: name, title_km: name, title_en: name, department_id: null, grade_id: 3, level: 3 });
  }

  saveDB();
  toast(`✅ ${t('addedMsg')}`);

  if (type === 'branch') {
    const sel = document.getElementById('f_branch');
    const opt = document.createElement('option');
    opt.value = DB.branches[DB.branches.length - 1].id;
    opt.textContent = name;
    opt.selected = true;
    sel.appendChild(opt);
  } else if (type === 'department') {
    const sel = document.getElementById('f_dept');
    const opt = document.createElement('option');
    opt.value = DB.departments[DB.departments.length - 1].id;
    opt.textContent = name;
    opt.selected = true;
    sel.appendChild(opt);
  } else if (type === 'position') {
    const sel = document.getElementById('f_pos');
    const opt = document.createElement('option');
    opt.value = DB.positions[DB.positions.length - 1].id;
    opt.textContent = name;
    opt.selected = true;
    sel.appendChild(opt);
  }
}

function previewPhoto(input) {
  const file = input.files[0];
  if (!file) return;
  if (file.size > 2 * 1024 * 1024) return toast('❌ រូបភាពធំពេក', 'error');
  const reader = new FileReader();
  reader.onload = (e) => {
    window._tempPhoto = e.target.result;
    document.getElementById('photoPreview').innerHTML = `<img src="${e.target.result}" class="w-24 h-24 rounded-full object-cover">`;
  };
  reader.readAsDataURL(file);
}

function insuranceRow(ins = {}, i) {
  const isKm = currentLang === 'km';
  return `<div class="grid grid-cols-1 md:grid-cols-5 gap-2 p-3 bg-slate-50 rounded-lg">
    <select class="input" onchange="updateInsurance(${i}, 'type', this.value)">
      ${DB.insurances.map(it => `<option value="${it.code}" ${ins.type===it.code?'selected':''}>${escapeHtml(locName(it))}</option>`).join('')}
    </select>
    <input class="input" placeholder="${isKm ? 'លេខកាត' : 'Card No.'}" value="${escapeHtml(ins.card_no || '')}" onchange="updateInsurance(${i}, 'card_no', this.value)">
    <input class="input" type="date" value="${ins.start_date || ''}" onchange="updateInsurance(${i}, 'start_date', this.value)">
    <select class="input" onchange="updateInsurance(${i}, 'status', this.value)">
      <option value="active" ${ins.status==='active'?'selected':''}>${t('stActive')}</option>
      <option value="inactive" ${ins.status==='inactive'?'selected':''}>${t('stInactive')}</option>
    </select>
    <button type="button" onclick="removeInsurance(${i})" class="text-red-500 hover:bg-red-50 px-2 rounded">🗑️</button>
  </div>`;
}
function renderInsuranceList() {
  document.getElementById('insuranceList').innerHTML = window._tempInsurances.length
    ? window._tempInsurances.map((i, idx) => insuranceRow(i, idx)).join('')
    : `<p class="text-center text-slate-400 py-4">${t('empNoData')}</p>`;
}
function addInsurance() {
  window._tempInsurances.push({ type: 'NSSF', card_no: '', start_date: new Date().toISOString().split('T')[0], status: 'active' });
  renderInsuranceList();
}
function updateInsurance(i, k, v) { window._tempInsurances[i][k] = v; }
function removeInsurance(i) { window._tempInsurances.splice(i, 1); renderInsuranceList(); }

function educationRow(e = {}, i) {
  const isKm = currentLang === 'km';
  return `<div class="grid grid-cols-1 md:grid-cols-6 gap-2 p-3 bg-slate-50 rounded-lg">
    <select class="input" onchange="updateEdu(${i}, 'level', this.value)">
      ${renderCatalogOptions(MASTER_CATALOGS.educationLevel, e.level || 'Bachelor')}
    </select>
    <input class="input md:col-span-2" placeholder="${isKm ? 'សាលា / សាកលវិទ្យាល័យ' : 'School / University'}" value="${escapeHtml(e.school || '')}" onchange="updateEdu(${i}, 'school', this.value)">
    <input class="input" placeholder="${isKm ? 'សញ្ញាបត្រ' : 'Degree'}" value="${escapeHtml(e.degree || '')}" onchange="updateEdu(${i}, 'degree', this.value)">
    <input class="input" placeholder="${isKm ? 'ជំនាញសិក្សា' : 'Field of Study'}" value="${escapeHtml(e.field || '')}" onchange="updateEdu(${i}, 'field', this.value)">
    <div class="flex gap-1">
      <input class="input" placeholder="${t('payYear')}" value="${escapeHtml(e.year || '')}" onchange="updateEdu(${i}, 'year', this.value)">
      <button type="button" onclick="removeEducation(${i})" class="text-red-500 hover:bg-red-50 px-2 rounded">🗑️</button>
    </div>
  </div>`;
}
function renderEduList() {
  document.getElementById('educationList').innerHTML = window._tempEdu.length
    ? window._tempEdu.map((e, i) => educationRow(e, i)).join('')
    : `<p class="text-center text-slate-400 py-4">${t('empNoData')}</p>`;
}
function addEducation() { window._tempEdu.push({ level: 'Bachelor', school: '', degree: '', field: '', year: '' }); renderEduList(); }
function updateEdu(i, k, v) { window._tempEdu[i][k] = v; }
function removeEducation(i) { window._tempEdu.splice(i, 1); renderEduList(); }

function historyRow(h = {}, i) {
  const isKm = currentLang === 'km';
  return `<div class="grid grid-cols-1 md:grid-cols-5 gap-2 p-3 bg-slate-50 rounded-lg">
    <input class="input" placeholder="${isKm ? 'ក្រុមហ៊ុន' : 'Company'}" value="${escapeHtml(h.company || '')}" onchange="updateHist(${i}, 'company', this.value)">
    <input class="input" placeholder="${t('position')}" value="${escapeHtml(h.position || '')}" onchange="updateHist(${i}, 'position', this.value)">
    <input class="input" type="month" value="${h.from || ''}" onchange="updateHist(${i}, 'from', this.value)">
    <input class="input" type="month" value="${h.to || ''}" onchange="updateHist(${i}, 'to', this.value)">
    <div class="flex gap-1">
      <input class="input" type="number" placeholder="${t('salary')}" value="${h.salary || 0}" onchange="updateHist(${i}, 'salary', +this.value)">
      <button type="button" onclick="removeHistory(${i})" class="text-red-500 hover:bg-red-50 px-2 rounded">🗑️</button>
    </div>
  </div>`;
}
function renderHistList() {
  document.getElementById('historyList').innerHTML = window._tempHist.length
    ? window._tempHist.map((h, i) => historyRow(h, i)).join('')
    : `<p class="text-center text-slate-400 py-4">${t('empNoData')}</p>`;
}
function addHistory() { window._tempHist.push({ company: '', position: '', from: '', to: '', salary: 0 }); renderHistList(); }
function updateHist(i, k, v) { window._tempHist[i][k] = v; }
function removeHistory(i) { window._tempHist.splice(i, 1); renderHistList(); }

function handleSkillInput(e) {
  if (e.key === 'Enter') {
    e.preventDefault();
    const v = e.target.value.trim();
    if (!v) return;
    if (!window._tempSkills.includes(v)) { window._tempSkills.push(v); renderSkillList(); }
    e.target.value = '';
  }
}
function renderSkillList() {
  document.getElementById('skillsList').innerHTML = window._tempSkills.length
    ? window._tempSkills.map((s, i) => `<span class="skill-chip">${escapeHtml(s)} <button type="button" onclick="removeSkill(${i})" class="text-red-500 ml-1">×</button></span>`).join('')
    : `<p class="text-slate-400 text-sm">${t('empNoData')}</p>`;
}
function removeSkill(i) { window._tempSkills.splice(i, 1); renderSkillList(); }

// =====================================================
// HANDLE DOCUMENT UPLOAD
// =====================================================
async function handleDocUpload(input) {
  if (!window._tempDocs) window._tempDocs = [];
  
  const category = document.getElementById('docCategory')?.value || 'other';
  const files = Array.from(input.files);
  
  if (files.length === 0) return;
  
  for (const file of files) {
    if (file.size > 25 * 1024 * 1024) {
  toast(`❌ ${file.name} ធំពេក (max 25MB)`, 'error');
  continue;
}
    
    const isPDF = file.type === 'application/pdf';
    const isImage = file.type.startsWith('image/');
    const isWord = file.type.includes('word') || file.name.endsWith('.doc') || file.name.endsWith('.docx');
    
    showLoading('កំពុង Upload ' + file.name + '...');
    
    try {
      const result = await uploadToCloudinary(file);
      
      const docData = {
        id: Date.now() + Math.random(),
        name: file.name,
        size: (file.size / 1024).toFixed(1) + ' KB',
        type: file.type || 'application/octet-stream',
        category: category,
        isPDF: isPDF,
        isImage: isImage,
        isWord: isWord,
        uploaded_at: new Date().toISOString(),
        url: result.secure_url,
        publicId: result.public_id,
        data: result.secure_url
      };
      
      window._tempDocs.push(docData);
      console.log('✅ Document added:', docData);
      renderDocList();
      toast(`✅ ${file.name}`);
    } catch (error) {
      console.error('Upload error:', error);
      toast(`❌ Error: ${error.message}`, 'error');
    }
  }
  
  hideLoading();
  input.value = '';
}


// ✅ Download Document (បង្ខំ Download)
function downloadDoc(url, filename) {
  if (!url) {
    toast('❌ គ្មាន URL', 'error');
    return;
  }
  
  console.log('Downloading:', url);
  showLoading('កំពុង Download...');
  
  // ✅ បន្ថែម ?fl_attachment ដើម្បីបង្ខំ Download
  let downloadUrl = url;
  if (url.includes('cloudinary.com')) {
    downloadUrl = url + (url.includes('?') ? '&' : '?') + 'fl_attachment=true';
  }
  
  // ✅ បើជា PDF ពី Cloudinary → ប្តូរទៅ raw/upload
  if (url.includes('/image/upload/') && url.endsWith('.pdf')) {
    downloadUrl = url.replace('/image/upload/', '/raw/upload/');
    downloadUrl = downloadUrl + (downloadUrl.includes('?') ? '&' : '?') + 'fl_attachment=true';
  }
  
  console.log('Download URL:', downloadUrl);
  
  fetch(downloadUrl, { 
    mode: 'cors',
    headers: { 'Accept': 'application/pdf, application/octet-stream, */*' }
  })
    .then(response => {
      if (!response.ok) throw new Error('HTTP ' + response.status);
      return response.blob();
    })
    .then(blob => {
      const link = document.createElement('a');
      link.href = URL.createObjectURL(blob);
      link.download = filename || 'download.pdf';
      link.style.display = 'none';
      document.body.appendChild(link);
      link.click();
      
      setTimeout(() => {
        document.body.removeChild(link);
        URL.revokeObjectURL(link.href);
      }, 100);
      
      hideLoading();
      toast('📥 Download ជោគជ័យ');
    })
    .catch(error => {
      console.error('Download error:', error);
      hideLoading();
      
      // ✅ Fallback: បង្ខំ Download ដោយ anchor tag
      const a = document.createElement('a');
      a.href = downloadUrl;
      a.download = filename || 'download.pdf';
      a.target = '_blank';
      a.style.display = 'none';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      
      toast('📥 កំពុង Download...');
    });
}


 // ✅ បង្ហាញ Documents Badges ក្នុង Table
function renderDocBadges(docs, empId) {
  if (!docs || docs.length === 0) {
    return '<span class="text-slate-300 text-xs">-</span>';
  }
  const counts = {};
  docs.forEach(d => {
    const catObj = getDocCategory(d.category);
    counts[catObj.code] = (counts[catObj.code] || 0) + 1;
  });

  let html = '<div class="flex gap-1 justify-center flex-wrap">';
  Object.entries(counts).forEach(([cat, count]) => {
    const catObj = getDocCategory(cat);
    const label = locName(catObj);
    html += `<button type="button"
      onclick="viewEmpDocs(${empId}, '${catObj.code}')"
      class="badge badge-blue cursor-pointer hover:bg-blue-200 transition"
      style="font-size:10px; padding:2px 6px; border:none;"
      title="${escapeHtml(t('view') + ': ' + label)}">${catObj.icon} ${count}</button>`;
  });
  html += '</div>';
  return html;
}

function viewEmpDocs(empId, category) {
  const emp = DB.employees.find(x => x.id === empId);
  if (!emp) { toast('❌ ' + t('empNoData'), 'error'); return; }
  const targetCode = getDocCategory(category).code;
  const docs = (emp.documents || []).filter(d => getDocCategory(d.category).code === targetCode);
  const cat = getDocCategory(targetCode);
  document.getElementById('modalContainer').classList.add('modal-lg');
  document.getElementById('modalContainer').classList.remove('modal-xl', 'modal-md');
  document.getElementById('modalTitle').textContent = `${cat.icon} ${locName(cat)} - ${emp.full_name}`;
  document.getElementById('modalBody').innerHTML = `
    <div class="mb-4 p-3 bg-blue-50 border border-blue-200 rounded-lg">
      <div class="font-medium text-blue-700">👤 ${escapeHtml(emp.full_name)}</div>
      <div class="text-xs text-blue-600">${t('empID')}: ${escapeHtml(emp.employee_id || emp.code)}</div>
    </div>
    ${docs.length ? `
      <div class="space-y-2">
        ${docs.map((d, idx) => {
          const fileIcon = d.isPDF ? '📕' : d.isImage ? '🖼️' : d.isWord ? '📘' : '📄';
          const fileUrl = d.url || d.data || '';
          return `
            <div class="flex items-center gap-3 p-3 border rounded-lg hover:bg-slate-50 transition">
              <div class="text-3xl">${fileIcon}</div>
              <div class="flex-1 min-w-0">
                <div class="font-medium text-sm truncate">${escapeHtml(d.name)}</div>
                <div class="text-xs text-slate-500 mt-1">${escapeHtml(d.size || '')}</div>
              </div>
              <div class="flex gap-1">
                <button type="button" onclick="previewDocFromList('${escapeHtml(targetCode)}', ${idx}, ${emp.id})" class="text-blue-600 hover:bg-blue-50 px-2 py-1 rounded text-xs" title="${t('preview')}">👁️</button>
                ${fileUrl ? `<a href="${escapeHtml(fileUrl)}" download="${escapeHtml(d.name)}" target="_blank" class="text-green-600 hover:bg-green-50 px-2 py-1 rounded text-xs" title="${t('download')}">⬇️</a>` : ''}
              </div>
            </div>
          `;
        }).join('')}
      </div>
    ` : `
      <div class="text-center py-8 text-slate-400"><div class="text-4xl mb-2">📭</div><p>${t('docNoDocs')}</p></div>
    `}
    <div class="flex justify-end mt-6 pt-4 border-t"><button onclick="closeModal()" class="btn btn-secondary">${t('close')}</button></div>
  `;
  openModal();
}

function previewDocFromList(category, index, empId) {
  const emp = DB.employees.find(x => x.id === empId);
  if (!emp) return;
  const targetCode = getDocCategory(category).code;
  const docs = (emp.documents || []).filter(d => getDocCategory(d.category).code === targetCode);
  const d = docs[index];
  if (!d) return;
  const fileUrl = d.url || d.data || '';
  if (!fileUrl) return toast('❌ No URL', 'error');
  if (fileUrl.startsWith('http')) { window.open(fileUrl, '_blank'); return; }
  const w = window.open('', '_blank');
  if (!w) return toast('❌ Popup blocked', 'error');
  if (d.isPDF) w.document.write(`<html><body style="margin:0;background:#1e293b;"><iframe src="${fileUrl}" style="width:100%;height:100vh;border:none;"></iframe></body></html>`);
  else w.document.write(`<html><body style="margin:0;background:#1e293b;display:flex;align-items:center;justify-content:center;height:100vh;"><img src="${fileUrl}" style="max-width:100%;max-height:100vh;object-fit:contain;"></body></html>`);
  w.document.close();
}

function renderDocList() {
  const list = window._tempDocs || [];
  if (list.length === 0) {
    document.getElementById('docList').innerHTML = `<div class="text-center py-8 text-slate-400"><div class="text-4xl mb-2">📭</div><p>${t('docNoDocs')}</p></div>`;
    return;
  }
  document.getElementById('docList').innerHTML = list.map((d, i) => {
    const cat = getDocCategory(d.category);
    const fileIcon = d.isPDF ? '📕' : d.isImage ? '🖼️' : d.isWord ? '📘' : '📄';
    const fileUrl = d.url || d.data || '';
    return `
      <div class="flex items-center gap-3 p-3 border rounded-lg hover:bg-slate-50 transition">
        <div class="text-3xl">${fileIcon}</div>
        <div class="flex-1 min-w-0">
          <div class="flex items-center gap-2 flex-wrap">
            <div class="font-medium text-sm truncate">${escapeHtml(d.name)}</div>
            <span class="badge badge-blue">${cat.icon} ${escapeHtml(locName(cat))}</span>
          </div>
          <div class="text-xs text-slate-500 mt-1">${escapeHtml(d.size || '')}</div>
        </div>
        <div class="flex gap-1">
          <button type="button" onclick="previewDoc(${i})" class="text-blue-600 hover:bg-blue-50 px-2 py-1 rounded text-xs" title="${t('preview')}">👁️</button>
          <button type="button" onclick="downloadDoc('${escapeHtml(fileUrl)}', '${escapeHtml(d.name)}')" class="text-green-600 hover:bg-green-50 px-2 py-1 rounded text-xs" title="${t('download')}">⬇️</button>
          <button type="button" onclick="removeDoc(${i})" class="text-red-600 hover:bg-red-50 px-2 py-1 rounded text-xs" title="${t('delete')}">🗑️</button>
        </div>
      </div>`;
  }).join('');
}

function previewDoc(i) {
  const d = (window._tempDocs || [])[i];
  if (!d) return toast('❌ រកមិនឃើញឯកសារ', 'error');
  const fileUrl = d.url || d.data || '';
  if (!fileUrl) return toast('❌ គ្មាន URL', 'error');
  if (fileUrl.startsWith('http')) { window.open(fileUrl, '_blank'); return; }
  const w = window.open('', '_blank');
  if (!w) return toast('❌ Browser បិទ Popup', 'error');
  if (d.isPDF) w.document.write(`<html><head><title>${escapeHtml(d.name)}</title></head><body style="margin:0;background:#1e293b;"><iframe src="${fileUrl}" style="width:100%;height:100vh;border:none;"></iframe></body></html>`);
  else if (d.isImage) w.document.write(`<html><head><title>${escapeHtml(d.name)}</title></head><body style="margin:0;background:#1e293b;display:flex;align-items:center;justify-content:center;height:100vh;"><img src="${fileUrl}" style="max-width:100%;max-height:100vh;object-fit:contain;"></body></html>`);
  else { w.close(); downloadDoc(fileUrl, d.name); return; }
  w.document.close();
}
 // =====================================================
// FORM VALIDATION HELPERS
// =====================================================
function validateEmail(email) {
  if (!email) return true;
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function validatePhone(phone) {
  if (!phone) return false;
  const cleaned = phone.replace(/[\s\-()]/g, '');
  return /^(0\d{8,9}|\+855\d{8,9})$/.test(cleaned);
}

function validateNationalId(nid) {
  if (!nid) return true;
  return /^\d{9,12}$/.test(nid.replace(/\s/g, ''));
}

function showFieldError(fieldId, message) {
  const field = document.getElementById(fieldId);
  if (!field) return;
  field.style.borderColor = '#ef4444';
  
  const oldErr = field.parentElement.querySelector('.field-error');
  if (oldErr) oldErr.remove();
  
  const err = document.createElement('p');
  err.className = 'field-error text-xs text-red-600 mt-1';
  err.textContent = '❌ ' + message;
  field.parentElement.appendChild(err);
}

function clearFieldErrors() {
  document.querySelectorAll('.field-error').forEach(e => e.remove());
  document.querySelectorAll('.input').forEach(i => {
    i.style.borderColor = '';
  });
}

function removeDoc(i) {
  if (!canEdit()) {
    toast('❌ ' + t('noPermission'), 'error');
    return;
  }
  if (!confirm(t('deleteConfirm'))) return;
  if (!Array.isArray(window._tempDocs)) window._tempDocs = [];
  window._tempDocs.splice(i, 1);
  if (typeof renderDocList === 'function') renderDocList();
  toast('🗑️ ' + t('deletedMsg'));
}
function saveEmpForm(e, id) {
  e.preventDefault();
  const isKm = currentLang === 'km';
  if (id && !canEdit()) { toast('❌ ' + t('noPermission'), 'error'); return; }
  if (!id && !canCreate()) { toast('❌ ' + t('noPermission'), 'error'); return; }

  try {
    clearFieldErrors();

    const fn = document.getElementById('f_fn').value.trim();
    const ln = document.getElementById('f_ln').value.trim();
    const phone = document.getElementById('f_phone').value.trim();
    const email = document.getElementById('f_email').value.trim();
    const nid = document.getElementById('f_nid').value.trim();
    const emgName = document.getElementById('f_emg_name').value.trim();
    const emgPhone = document.getElementById('f_emg_phone').value.trim();
    const salary = +document.getElementById('f_salary').value;

    let hasError = false;
    if (!fn) { showFieldError('f_fn', isKm ? 'សូមបំពេញឈ្មោះខ្មែរ' : 'Khmer name is required'); hasError = true; }
    if (!ln) { showFieldError('f_ln', isKm ? 'សូមបំពេញឈ្មោះឡាតាំង' : 'English name is required'); hasError = true; }
    if (!phone) { showFieldError('f_phone', isKm ? 'សូមបំពេញលេខទូរស័ព្ទ' : 'Phone is required'); hasError = true; }
    else if (!validatePhone(phone)) { showFieldError('f_phone', isKm ? 'លេខទូរស័ព្ទមិនត្រឹមត្រូវ' : 'Invalid phone format'); hasError = true; }

    if (!emgName) { showFieldError('f_emg_name', isKm ? 'សូមបំពេញឈ្មោះអ្នកទំនាក់ទំនងបន្ទាន់' : 'Emergency contact name required'); hasError = true; }
    if (!emgPhone) { showFieldError('f_emg_phone', isKm ? 'សូមបំពេញទូរស័ព្ទបន្ទាន់' : 'Emergency phone required'); hasError = true; }
    else if (!validatePhone(emgPhone)) { showFieldError('f_emg_phone', isKm ? 'លេខទូរស័ព្ទមិនត្រឹមត្រូវ' : 'Invalid phone format'); hasError = true; }

    if (email && !validateEmail(email)) { showFieldError('f_email', isKm ? 'អ៊ីមែលមិនត្រឹមត្រូវ' : 'Invalid email address'); hasError = true; }
    if (nid && !validateNationalId(nid)) { showFieldError('f_nid', isKm ? 'អត្តសញ្ញាណប័ណ្ណត្រូវមាន 9-12 ខ្ទង់' : 'National ID must be 9-12 digits'); hasError = true; }
    if (salary < 0) { showFieldError('f_salary', isKm ? 'ប្រាក់ខែមិនអាចអវិជ្ជមាន' : 'Salary cannot be negative'); hasError = true; }

    const empIdInput = document.getElementById('f_employee_id').value.trim();
    if (empIdInput) {
      const dup = DB.employees.find(x => x.employee_id === empIdInput && x.id !== id);
      if (dup) { showFieldError('f_employee_id', isKm ? 'អត្តលេខនេះមានរួចហើយ' : 'Employee ID already exists'); hasError = true; }
    }

    if (hasError) {
      toast('❌ ' + t('fillRequired'), 'error');
      return;
    }

    if (!window._tempDocs) window._tempDocs = [];
    if (!window._tempEdu) window._tempEdu = [];
    if (!window._tempSkills) window._tempSkills = [];
    if (!window._tempHist) window._tempHist = [];
    if (!window._tempInsurances) window._tempInsurances = [];

    const data = {
      employee_id: empIdInput,
      first_name: fn, last_name: ln, full_name: fn + ' ' + ln,
      gender: document.getElementById('f_gender').value,
      date_of_birth: document.getElementById('f_dob').value,
      nationality: document.getElementById('f_nation').value,
      marital_status: document.getElementById('f_marital').value,
      children_son: +document.getElementById('f_son').value || 0,
      children_daughter: +document.getElementById('f_daughter').value || 0,
      national_id: nid,
      national_id_expiry: document.getElementById('f_nid_exp').value,
      national_id_status: document.getElementById('f_nid_status').value,
      driving_license_no: document.getElementById('f_dl_no').value,
      driving_license_expiry: document.getElementById('f_dl_exp').value,
      driving_license_status: document.getElementById('f_dl_status').value,
      phone: phone,
      phone2: document.getElementById('f_phone2').value,
      email: email,
      province: document.getElementById('addrProvince')?.value || '',
district: document.getElementById('addrDistrict')?.value || '',
commune: document.getElementById('addrCommune')?.value || '',
village: document.getElementById('addrVillage')?.value || '',
street_house: document.getElementById('addrStreet')?.value || '',
postal_code: document.getElementById('f_postal_code')?.value || '',
address: document.getElementById('f_addr')?.value || '',
current_address: document.getElementById('f_addr')?.value || '',
      emergency_name: emgName,
      emergency_relationship: document.getElementById('f_emg_rel').value,
      emergency_phone: emgPhone,
      branch_id: +document.getElementById('f_branch').value || null,
      department_id: document.getElementById('f_dept').value ? +document.getElementById('f_dept').value : null,
      position_id: +document.getElementById('f_pos').value,
      grade_id: +document.getElementById('f_grade').value,
      hire_date: document.getElementById('f_hire').value,
      status: document.getElementById('f_status').value,
      base_salary: salary,
      education: window._tempEdu,
      skills: window._tempSkills,
      employment_history: window._tempHist,
      documents: window._tempDocs,
      insurances: window._tempInsurances,
      photo: window._tempPhoto,
      route_type: document.getElementById('f_route_type').value,
      truck_type: document.getElementById('f_truck_type').value,
      has_nssf: document.getElementById('f_has_nssf')?.checked || !!(document.getElementById('f_nssf_no')?.value.trim()),
      nssf_no: document.getElementById('f_nssf_no')?.value.trim() || '',
      nssf_date: document.getElementById('f_nssf_date')?.value || '',
      tax_declared: document.getElementById('f_tax_declared')?.checked || !!(document.getElementById('f_tax_name')?.value.trim() || document.getElementById('f_tax_tin')?.value.trim()),
      tax_name: document.getElementById('f_tax_name')?.value.trim() || '',
      tax_tin: document.getElementById('f_tax_tin')?.value.trim() || '',
      tax_date: document.getElementById('f_tax_date')?.value || '',
      tax_spouse: !!document.getElementById('f_tax_spouse')?.checked,
      tax_children: Math.max(0, +(document.getElementById('f_tax_children')?.value || 0))
    };

    if (id) {
      Object.assign(DB.employees.find(x => x.id === id), data);
      logAudit(currentUser.id, 'UPDATE_EMPLOYEE', 'employee', id, `Updated ${data.full_name}`);
      toast('✅ ' + t('updatedMsg'));
    } else {
      data.id = DB.nextId.emp++;
      data.code = 'EMP' + String(data.id).padStart(4, '0');
      data.created_at = new Date().toISOString();
      DB.employees.push(data);
      logAudit(currentUser.id, 'CREATE_EMPLOYEE', 'employee', data.id, `Created ${data.full_name}`);
      toast('✅ ' + t('addedMsg'));
    }

    saveDB();
    closeModal();
    filterEmployees();
  } catch (err) {
    console.error('❌ Error in saveEmpForm:', err);
    toast('❌ Error: ' + err.message, 'error');
  }
}

function showLoading(arg1, arg2) {
  const overlay = document.getElementById('loadingOverlay');
  const textEl = document.getElementById('loadingText');
  if (arg1 === false) {
    if (overlay) overlay.classList.remove('active');
    return;
  }
  const msg = typeof arg1 === 'string' ? arg1 : (arg2 || t('loadingText'));
  if (textEl) textEl.textContent = msg;
  if (overlay) overlay.classList.add('active');
}

function hideLoading() {
  const overlay = document.getElementById('loadingOverlay');
  if (overlay) overlay.classList.remove('active');
}

function withLoading(text, fn) {
  showLoading(text);
  setTimeout(() => {
    try { fn(); } finally { hideLoading(); }
  }, 50);
}

// =====================================================
// DARK MODE (moved OUTSIDE saveEmpForm)
// =====================================================
function toggleDarkMode() {
  document.body.classList.toggle('dark-mode');
  const isDark = document.body.classList.contains('dark-mode');
  localStorage.setItem('hr_dark_mode', isDark ? '1' : '0');
  const btn = document.getElementById('darkModeBtn');
  if (btn) btn.textContent = isDark ? '☀️' : '🌙';
}

function initDarkMode() {
  if (localStorage.getItem('hr_dark_mode') === '1') {
    document.body.classList.add('dark-mode');
    const btn = document.getElementById('darkModeBtn');
    if (btn) btn.textContent = '☀️';
  }
}

function viewEmpProfile(id) {
  const e = DB.employees.find(x => x.id === id);
  if (!e) return;
  const isKm = currentLang === 'km';
  document.getElementById('modalContainer').classList.add('modal-lg');
  document.getElementById('modalContainer').classList.remove('modal-xl', 'modal-md');
  document.getElementById('modalTitle').textContent = t('empProfileTitle');
  const att = DB.attendance.filter(a => a.employee_id === id).slice(-7).reverse();

  document.getElementById('modalBody').innerHTML = `
    <div class="flex items-start gap-6 mb-6 p-5 bg-gradient-to-br from-blue-50 to-indigo-50 rounded-xl">
      ${e.photo
        ? `<img src="${e.photo}" class="w-24 h-24 rounded-full object-cover border-4 border-white shadow-lg">`
        : `<div class="avatar-circle w-24 h-24 text-4xl border-4 border-white shadow-lg">${escapeHtml(e.full_name.charAt(0))}</div>`}
      <div class="flex-1">
        <h2 class="text-2xl font-bold text-slate-800">${escapeHtml(e.full_name)}</h2>
        <p class="text-green-600 font-mono text-sm">${t('empID')}: ${escapeHtml(e.employee_id || '-')}</p>
        <p class="text-blue-600 font-mono text-sm">${escapeHtml(e.code)}</p>
        <div class="mt-2 flex flex-wrap gap-2">
          ${statusBadge(e.status)}
          <span class="badge badge-blue">${escapeHtml(getDeptName(e.department_id))}</span>
          <span class="badge badge-purple">${escapeHtml(getPosName(e.position_id))}</span>
        </div>
      </div>
      <div class="flex flex-col gap-2">
        <button onclick="printProfilePDF(${e.id})" class="btn btn-primary btn-sm">${t('empPrintProfile')}</button>
        <button onclick="printEmployeeContract(${e.id})" class="btn btn-secondary btn-sm">${t('empPrintContract')}</button>
      </div>
    </div>

    <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
      <div class="card">
        <h3 class="font-bold mb-3 pb-2 border-b">👤 ${t('empTabBasic')}</h3>
        <div class="space-y-1">
          <div class="info-row"><span class="info-label">${t('empGender')}</span><span class="info-value">${escapeHtml(getCatalogLabel(MASTER_CATALOGS.gender, e.gender, '-'))}</span></div>
          <div class="info-row"><span class="info-label">${t('empDOB')}</span><span class="info-value">${e.date_of_birth || '-'}</span></div>
          <div class="info-row"><span class="info-label">${isKm ? 'សញ្ជាតិ' : 'Nationality'}</span><span class="info-value">${escapeHtml(e.nationality || '-')}</span></div>
          <div class="info-row"><span class="info-label">${t('empMaritalStatus')}</span><span class="info-value">${escapeHtml(getCatalogLabel(MASTER_CATALOGS.maritalStatus, e.marital_status, '-'))}</span></div>
          <div class="info-row"><span class="info-label">${t('empNationalId')}</span><span class="info-value">${escapeHtml(e.national_id || '-')}</span></div>
        </div>
      </div>

      <div class="card">
        <h3 class="font-bold mb-3 pb-2 border-b">📞 ${t('empTabContact')}</h3>
        <div class="space-y-1">
          <div class="info-row"><span class="info-label">${t('phone')}</span><span class="info-value">${escapeHtml(e.phone || '-')}</span></div>
          <div class="info-row"><span class="info-label">${t('email')}</span><span class="info-value">${escapeHtml(e.email || '-')}</span></div>
          <div class="info-row"><span class="info-label">${t('empTabEmergency')}</span><span class="info-value">${escapeHtml(e.emergency_name || '-')} ${escapeHtml(e.emergency_phone || '')}</span></div>
        </div>
      </div>

      <div class="card">
        <h3 class="font-bold mb-3 pb-2 border-b">💼 ${t('empTabWork')}</h3>
        <div class="space-y-1">
          <div class="info-row"><span class="info-label">${t('department')}</span><span class="info-value">${escapeHtml(getDeptName(e.department_id))}</span></div>
          <div class="info-row"><span class="info-label">${t('position')}</span><span class="info-value">${escapeHtml(getPosName(e.position_id))}</span></div>
          <div class="info-row"><span class="info-label">${t('empGrade')}</span><span class="info-value">${escapeHtml(getGradeName(e.grade_id))}</span></div>
          <div class="info-row"><span class="info-label">${t('empHireDate')}</span><span class="info-value">${e.hire_date || '-'}</span></div>
          <div class="info-row"><span class="info-label">${t('empServiceYears')}</span><span class="info-value text-blue-600 font-bold">${calculateYearsOfService(e.hire_date)}</span></div>
          <div class="info-row"><span class="info-label">${t('empRouteType')}</span><span class="info-value">${e.route_type ? escapeHtml(getCatalogLabel(MASTER_CATALOGS.routeType, e.route_type, '-')) : '-'}</span></div>
          <div class="info-row"><span class="info-label">${t('empTruckType')}</span><span class="info-value">${e.truck_type ? escapeHtml(getCatalogLabel(MASTER_CATALOGS.truckType, e.truck_type, '-')) : '-'}</span></div>
        </div>
      </div>

      <div class="card">
        <h3 class="font-bold mb-3 pb-2 border-b">💰 ${t('salary')}</h3>
        <div class="info-row"><span class="info-label">${t('payBase')}</span><span class="info-value text-lg text-green-600">$${e.base_salary || 0}</span></div>
      </div>
    </div>

    ${e.insurances?.length ? `
      <div class="card mt-4">
        <h3 class="font-bold mb-3 pb-2 border-b">🛡️ ${isKm ? 'ធានារ៉ាប់រង' : 'Insurance'}</h3>
        <div class="grid grid-cols-2 gap-2">
          ${e.insurances.map(i => `<div class="p-2 border rounded"><div class="font-medium">${escapeHtml(i.type)}</div><div class="text-xs">${escapeHtml(i.card_no || '-')} · ${escapeHtml(i.status)}</div></div>`).join('')}
        </div>
      </div>
    ` : ''}

    ${e.education?.length ? `
      <div class="card mt-4">
        <h3 class="font-bold mb-3 pb-2 border-b">🎓 ${t('empEducation')}</h3>
        ${e.education.map(ed => `<div class="p-2 border-l-4 border-blue-500 bg-blue-50 rounded mb-2"><div class="font-medium">${escapeHtml(getCatalogLabel(MASTER_CATALOGS.educationLevel, ed.level, ed.level))} - ${escapeHtml(ed.field || ed.degree || '')}</div><div class="text-sm">${escapeHtml(ed.school || '')} · ${escapeHtml(ed.year || '')}</div></div>`).join('')}
      </div>
    ` : ''}

    ${e.skills?.length ? `
      <div class="card mt-4">
        <h3 class="font-bold mb-3 pb-2 border-b">🎯 ${t('empSkills')}</h3>
        <div>${e.skills.map(s => `<span class="skill-chip">${escapeHtml(s)}</span>`).join('')}</div>
      </div>
    ` : ''}
    ${e.documents && e.documents.length > 0 ? `
      <div class="card mt-4">
        <h3 class="font-bold mb-3 pb-2 border-b">📎 ${t('empTabDocs')} (${e.documents.length})</h3>
        <div class="grid grid-cols-2 md:grid-cols-4 gap-2">
          ${e.documents.map(d => {
            const cat = getDocCategory(d.category);
            return `
            <div class="border rounded-lg p-2 text-center hover:bg-slate-50 cursor-pointer" onclick="window.open('${escapeHtml(d.url || d.data)}', '_blank')">
              <div class="text-3xl mb-1">${d.isPDF ? '📕' : d.isImage ? '🖼️' : d.isWord ? '📘' : '📄'}</div>
              <div class="text-xs truncate font-medium">${escapeHtml(d.name)}</div>
              <div class="text-[10px] text-slate-500">${cat.icon} ${escapeHtml(locName(cat))} · ${escapeHtml(d.size || '')}</div>
            </div>
          `;
          }).join('')}
        </div>
      </div>
    ` : ''}
    <div class="card mt-4">
      <h3 class="font-bold mb-3 pb-2 border-b">⏰ ${t('attendance')}</h3>
      <table class="w-full text-sm">
        <thead class="bg-slate-50"><tr><th class="p-2 text-left">${t('date')}</th><th class="p-2 text-left">${t('attCheckIn')}</th><th class="p-2 text-left">${t('attCheckOut')}</th><th class="p-2 text-left">${t('status')}</th></tr></thead>
        <tbody>${att.map(a => `<tr class="border-t"><td class="p-2">${a.work_date}</td><td class="p-2 font-mono">${a.check_in || '-'}</td><td class="p-2 font-mono">${a.check_out || '-'}</td><td class="p-2">${statusBadge(a.status)}</td></tr>`).join('') || `<tr><td colspan="4" class="text-center p-4 text-slate-400">${t('empNoData')}</td></tr>`}</tbody>
      </table>
    </div>
  `;
  openModal();
}
function printEmployeeContract(empId) {
  const emp = DB.employees.find(x => x.id === empId);
  if (!emp) {
    toast('❌ រកមិនឃើញបុគ្គលិក', 'error');
    return;
  }

  const KHMER_DIGITS = ['០', '១', '២', '៣', '៤', '៥', '៦', '៧', '៨', '៩'];

  function toKhmerNum(value) {
    if (value === null || value === undefined) return '';
    return String(value).replace(/\d/g, d => KHMER_DIGITS[d] || d);
  }

  function pad2Khmer(num) {
    return toKhmerNum(String(num).padStart(2, '0'));
  }

  function escapeHtml(value) {
    if (value === null || value === undefined) return '';
    return String(value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function parseLocalDate(dateStr) {
    if (!dateStr) return null;
    const isoMatch = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(String(dateStr).trim());
    if (isoMatch) {
      const d = new Date(Number(isoMatch[1]), Number(isoMatch[2]) - 1, Number(isoMatch[3]));
      return Number.isNaN(d.getTime()) ? null : d;
    }
    const d = new Date(dateStr);
    return Number.isNaN(d.getTime()) ? null : new Date(d.getFullYear(), d.getMonth(), d.getDate());
  }

  function calculateExactAge(dobStr, refDate = new Date()) {
    const dob = parseLocalDate(dobStr);
    if (!dob) return null;

    let age = refDate.getFullYear() - dob.getFullYear();
    const monthDiff = refDate.getMonth() - dob.getMonth();
    if (monthDiff < 0 || (monthDiff === 0 && refDate.getDate() < dob.getDate())) {
      age -= 1;
    }
    return age >= 0 && age < 120 ? age : null;
  }

  function addMonthsSafe(date, months) {
    const result = new Date(date.getTime());
    const originalDay = result.getDate();
    result.setDate(1);
    result.setMonth(result.getMonth() + months);
    const lastDay = new Date(result.getFullYear(), result.getMonth() + 1, 0).getDate();
    result.setDate(Math.min(originalDay, lastDay));
    return result;
  }

  function formatKhmerDate(date) {
    return {
      day: pad2Khmer(date.getDate()),
      month: pad2Khmer(date.getMonth() + 1),
      year: toKhmerNum(date.getFullYear())
    };
  }

  function computeContractDates(hireDateStr, today = new Date()) {
    const todayLocal = new Date(today.getFullYear(), today.getMonth(), today.getDate());
    // ✅ ដាក់ថ្ងៃទី ០១ ខែ ០១ ជារៀងរាល់ឆ្នាំ (ឆ្នាំប្តូរស្វ័យប្រវត្តិ)
    const signDateObj = new Date(todayLocal.getFullYear(), 0, 1);
    let startDateObj;

    const hireDate = parseLocalDate(hireDateStr);
    if (hireDate) {
      const oneYearAnniversary = addMonthsSafe(hireDate, 12);

      // ធ្វើការបាន >= ១ឆ្នាំ -> ចាប់ពី ០១/០១ ឆ្នាំបច្ចុប្បន្ន
      // ធ្វើការមិនទាន់បាន ១ឆ្នាំ -> បូក ៣ខែក្រោយថ្ងៃចូលធ្វើការ (បញ្ចប់សាកល្បង)
      startDateObj = todayLocal >= oneYearAnniversary
        ? new Date(todayLocal.getFullYear(), 0, 1)
        : addMonthsSafe(hireDate, 3);
    } else {
      startDateObj = todayLocal;
    }

    const endDateObj = addMonthsSafe(startDateObj, 12);

    return {
      sign: formatKhmerDate(signDateObj),
      start: formatKhmerDate(startDateObj),
      end: formatKhmerDate(endDateObj)
    };
  }

  function getContractStyles() {
    return `
      @page {
        size: A4;
        margin: 17mm 14mm 17mm 14mm;
        @bottom-center {
          content: "Page " counter(page) " of " counter(pages);
          font-family: 'Khmer OS Siemreap', 'Siemreap', sans-serif;
          font-size: 9px;
          color: #444;
        }
        @bottom-right {
          content: "ជាឯកសារសម្ងាត់";
          font-family: 'Khmer OS Siemreap', 'Siemreap', sans-serif;
          font-size: 9px;
          font-style: italic;
          color: #666;
        }
      }

      * { box-sizing: border-box; }

      html, body {
        margin: 0;
        padding: 0;
        color: #000;
        font-family: 'Khmer OS Siemreap', 'Siemreap', sans-serif;
        font-size: 16px;
        line-height: 1.75;
        word-break: normal;
        overflow-wrap: normal;
        hyphens: none;
        -webkit-print-color-adjust: exact;
        print-color-adjust: exact;
      }

      @media screen {
        html {
          background: #f1f5f9;
          padding: 20px 12px;
        }
        body {
          width: 210mm;
          max-width: 100%;
          margin: 0 auto;
          padding: 17mm 14mm;
          background: #ffffff;
          box-shadow: 0 4px 20px rgba(15, 23, 42, 0.08);
          border-radius: 4px;
        }
      }

      .cover-page {
        position: relative;
        width: 100%;
        height: 254mm;
        page-break-after: always;
        break-after: page;
      }

      .cover-government {
        text-align: center;
        font-family: 'Khmer OS Muol Light', 'Moul', serif;
        font-size: 15.5px;
        line-height: 1.75;
      }

      .cover-government h1 { margin: 0; font: inherit; }
      .cover-divider { display: block; margin: 2.5mm auto 0; }

      .cover-brand {
  position: absolute;
  top: 16mm;
  left: 2mm;
  width: max-content;
  min-width: 175px;
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
}

.cover-brand img {
  width: auto;
  max-width: 155px;
  max-height: 82px;
  object-fit: contain;
  display: block;
}

.cover-company-name {
  margin-top: 2mm;
  font-family: 'Khmer OS Muol Light', 'Moul', serif;
  font-size: 10.5px;
  line-height: 1.4;
  white-space: nowrap;
}

      .cover-title {
        position: absolute;
        top: 84mm;
        left: 0;
        width: 100%;
        text-align: center;
        font-family: 'Khmer OS Muol Light', 'Moul', serif;
        font-size: 20.5px;
        margin: 0;
      }

      .cover-employee {
        position: absolute;
        top: 112mm;
        left: 16%;
        width: 68%;
        font-size: 16px;
        line-height: 2.3;
      }

      .cover-employee .field {
        display: flex;
        align-items: baseline;
        margin-bottom: 4mm;
      }

      .cover-employee .field-label { width: 120px; flex: 0 0 120px; }
      .cover-employee .field-value { flex: 1; }

      .content { width: 100%; text-align: left; }

      .doc-title {
        text-align: center;
        font-family: 'Khmer OS Muol Light', 'Moul', serif;
        font-size: 19px;
        margin: 0 0 3.5mm;
      }

      .content p {
        margin: 0 0 3.2mm;
        text-indent: 18px;
        orphans: 3;
        widows: 3;
      }

      .content p.no-indent { text-indent: 0; }
      .content p.center-line { text-align: center; text-indent: 0; }

      .content h3.article-heading {
        font-family: 'Khmer OS Siemreap', 'Siemreap', sans-serif;
        font-weight: 700;
        font-size: 16.5px;
        line-height: 1.65;
        margin: 4.2mm 0 2.4mm;
        text-indent: 0;
        page-break-after: avoid;
        break-after: avoid;
      }

      .article-prefix {
        text-decoration: underline;
        text-underline-offset: 3px;
      }

      .content ul.contract-list {
        margin: 1.2mm 0 3mm 7mm;
        padding-left: 3.5mm;
      }

      .content ul.contract-list li {
        margin: 0 0 2mm;
        orphans: 2;
        widows: 2;
      }

      .content ul.req-list {
        margin: 1mm 0 2.8mm 5mm;
        padding: 0;
        list-style: none;
      }

      .content ul.req-list li {
        display: flex;
        justify-content: space-between;
        align-items: baseline;
        gap: 12px;
        margin-bottom: 1.2mm;
      }

      .content ul.req-list li .req-label::before { content: "- "; }
      .content ul.req-list li .req-qty { white-space: nowrap; flex-shrink: 0; }

      .signature-section {
        display: flex;
        justify-content: space-between;
        align-items: flex-start;
        width: 100%;
        margin-top: 8mm;
        page-break-inside: avoid;
        break-inside: avoid;
      }

      .signature-box { width: 31%; text-align: center; font-size: 14.5px; }
      .signature-box .role { font-weight: 700; line-height: 1.55; min-height: 12mm; }
      .signature-box .signature-space { height: 20mm; }
      .signature-box .meta { text-align: left; padding-left: 6mm; line-height: 1.8; }

      .no-print {
        text-align: center;
        margin-top: 20px;
        padding: 14px 0 24px;
        border-top: 1px dashed #cbd5e1;
      }

      .btn-print, .btn-close {
        padding: 10px 24px;
        font-size: 13px;
        cursor: pointer;
        color: #fff;
        border: 0;
        border-radius: 6px;
        font-family: 'Khmer OS Siemreap', 'Siemreap', sans-serif;
        margin: 0 5px;
      }

      .btn-print { background: #1e40af; }
      .btn-close { background: #64748b; }

      @media print {
        html, body {
          width: auto !important;
          margin: 0 !important;
          padding: 0 !important;
          background: #ffffff !important;
          box-shadow: none !important;
        }
        .no-print { display: none !important; }
      }
    `;
  }

  function buildCoverPageHtml(data) {
    const logoHtml = data.companyLogo
      ? `<img src="${escapeHtml(data.companyLogo)}" alt="Company Logo">`
      : '';

    return `
      <div class="cover-page">
        <div class="cover-government">
          <h1>ព្រះរាជាណាចក្រកម្ពុជា</h1>
          <h1>ជាតិ សាសនា ព្រះមហាក្សត្រ</h1>
          <svg class="cover-divider" width="160" height="14" viewBox="0 0 250 20" aria-hidden="true">
            <line x1="10" y1="10" x2="105" y2="10" stroke="black" stroke-width="1.2" />
            <circle cx="115" cy="10" r="2.5" fill="black" />
            <circle cx="125" cy="10" r="4" fill="none" stroke="black" stroke-width="1.2" />
            <circle cx="125" cy="10" r="1.5" fill="black" />
            <circle cx="135" cy="10" r="2.5" fill="black" />
            <line x1="145" y1="10" x2="240" y2="10" stroke="black" stroke-width="1.2" />
          </svg>
        </div>

        <div class="cover-brand">
          ${logoHtml}
          <div class="cover-company-name">ក្រុមហ៊ុន សុកន ត្រេនស្ព័ត</div>
        </div>

        <h2 class="cover-title">កិច្ចសន្យាការងារ</h2>

        <div class="cover-employee">
          <div class="field">
            <div class="field-label">លោក</div>
            <div class="field-value">: <b>${data.fullName}</b></div>
          </div>
          <div class="field">
            <div class="field-label">មុខតំណែង</div>
            <div class="field-value">: <b>${data.positionName}</b></div>
          </div>
        </div>
      </div>
    `;
  }

  function buildContractBodyHtml(data) {
    const { sign, start, end } = data.dates;

    return `
      <div class="content">
        <h2 class="doc-title">កិច្ចសន្យាការងារ</h2>

        <p class="center-line" style="margin-bottom: 3.5mm;">
          កិច្ចសន្យានេះធ្វើនៅ រាជធានីភ្នំពេញ, ថ្ងៃទី <b>${sign.day}</b> ខែ <b>${sign.month}</b> ឆ្នាំ <b>${sign.year}</b>
        </p>

        <p class="center-line" style="margin: 3mm 0;"><b>រវាង</b></p>

        <p>
          <b>ក្រុមហ៊ុន សុកន ត្រេនស្ព័ត</b> ការិយាល័យកណ្តាលអគារលេខ <b>#284EF ផ្លូវ ម៉ៅសេទុង (២៤៥) ភូមិ ០៤ សង្កាត់ ទំនប់ទឹក ខណ្ឌ បឹងកេងកង</b> រាជធានីភ្នំពេញ តំណាងស្របច្បាប់ដោយលោក <b>ឈឹម សុកន</b> មានតួនាទីជា អគ្គនាយកក្រុមហ៊ុន ជាភាគី <b>និយោជក</b> ។
        </p>

        <p class="center-line" style="margin: 3mm 0;"><b>និង</b></p>

        <p class="no-indent">
          ឈ្មោះ <b>${data.khmerName}</b> ភេទ <b>${data.genderKh}</b> អាយុ <b>${data.ageKh}</b> សញ្ជាតិ ខ្មែរ កាន់អត្តសញ្ញាណប័ណ្ណលេខ <b>${data.nationalId}</b> អាសយដ្ឋានបច្ចុប្បន្ន <b>${data.address}</b> ជាភាគី <b>និយោជិត</b>។
        </p>

        <p class="center-line" style="margin: 4.5mm 0 3mm;"><b>ភាគីទាំងពីរបានព្រមព្រៀងគ្នាតាមលក្ខខណ្ឌដូចតទៅ៖</b></p>

        <h3 class="article-heading"><span class="article-prefix">ប្រការ១</span> : គោលបំណង</h3>
        <p>កិច្ចសន្យានេះបង្កើតបានជា(ខ)ចែង និងលក្ខខណ្ឌសម្រាប់ការងាររបស់<b>និយោជិត</b> ជាមួយ<b>និយោជក</b> ។</p>

        <h3 class="article-heading"><span class="article-prefix">ប្រការ២</span> : លក្ខខណ្ឌការចាប់ឱ្យចូលធ្វើការងារ និងមុខតំណែង ទីតាំង</h3>
        <p><b>និយោជិត</b> ដែលមានអាយុចាប់ពី ១៨ ឆ្នាំឡើងទៅ មានសុខភាពល្អ និងមានកម្រិតជំនាញដែលស្របតាមតម្រូវការរបស់ក្រុមហ៊ុន អាចស្នើចូលបម្រើការងារបាន។</p>
        <p>បែបបទដែលត្រូវបំពេញមុនចូលបម្រើការងារមានដូចខាងក្រោម៖</p>
        <ul class="req-list">
          <li><span class="req-label">ពាក្យស្នើសុំចូលធ្វើការងារ</span><span class="req-qty">ចំនួន១ច្បាប់</span></li>
          <li><span class="req-label">ប្រវត្តិរូបសង្ខេប</span><span class="req-qty">ចំនួន១ច្បាប់</span></li>
          <li><span class="req-label">សេក្ដីថតចម្លងអត្តសញ្ញាណប័ណ្ណ ឬឯកសារដែលមានតម្លៃស្មើ</span><span class="req-qty">ចំនួន១ច្បាប់</span></li>
          <li><span class="req-label">សញ្ញាបត្រ ឬវិញ្ញាបនបត្របញ្ជាក់ការសិក្សា(បើមាន)</span><span class="req-qty">ចំនួន១ច្បាប់</span></li>
        </ul>
        <p><b>២.១ និយោជិត</b></p>
        <p class="no-indent">មានមុខតំណែងជា <b>${data.positionName}</b> នឹងត្រូវបំពេញការងារនៅ ផែស្ងួត <b>សុកន ត្រេនស្ព័ត</b> ស្ថិតនៅ ៥០ ផ្លូវលំ ភូមិ ត្រពាំងថ្លឹង សង្កាត់ចោមចៅ ខណ្ឌពោធិសែនជ័យ រាជធានីភ្នំពេញ។ <b>និយោជិត</b> នឹងចាប់ផ្ដើមការងារចាប់ពីថ្ងៃទី <b>${start.day}</b> ខែ <b>${start.month}</b> ឆ្នាំ <b>${start.year}</b> ។</p>
        <p><b>២.២ និយោជិត</b></p>
        <p>អាចត្រូវផ្លាស់ប្ដូរទីកន្លែងការងាររបស់ខ្លួនតាមការតម្រូវ និងតាមការចាត់តាំងរបស់<b>និយោជក</b>។</p>

        <h3 class="article-heading"><span class="article-prefix">ប្រការ៣</span> : អាណត្តិការងារ និងប្រាក់ឈ្នួលសុទ្ធសាទ</h3>
        <p><b>៣.១ : អាណត្តិការងារ</b></p>
        <p>អាណត្តិនៃកិច្ចសន្យាស្តីពីការងារនេះ មានរយៈពេល <b>០១ (មួយ) ឆ្នាំ</b> ហើយកិច្ចសន្យានេះមានសុពលភាពគិតចាប់ពីថ្ងៃទី <b>${start.day}</b> ខែ <b>${start.month}</b> ឆ្នាំ <b>${start.year}</b> ដល់ថ្ងៃទី <b>${end.day}</b> ខែ <b>${end.month}</b> ឆ្នាំ <b>${end.year}</b> ។</p>
        <p><b>៣.២ : ប្រាក់ឈ្នួលសុទ្ធសាទ</b></p>
        <p><b>និយោជិត</b> មានសិទ្ធិទទួលបានប្រាក់ឈ្នួលគោលចំនួន <b>USD ${data.salaryFormatted} (${data.salaryWords})</b> ក្នុង <b>០១ (មួយ) ខែ</b> ។ ពន្ធលើប្រាក់បៀវត្ស នឹងត្រូវកាត់ទុកដោយ <b>និយោជក</b> ដើម្បីបង់ពន្ធជូនរដ្ឋ។</p>

        <h3 class="article-heading"><span class="article-prefix">ប្រការ៤.</span>សម្រាប់ការងារធម្មតា</h3>
        <p><b>៤.១ : ពេលម៉ោងធ្វើការ និងការឈប់សម្រាក</b></p>
        <p><b>ក. និយោជិត</b> ត្រូវបំពេញការងារ <b>១២ ( ដបពីរ ) ម៉ោង</b> ក្នុងមួយថ្ងៃ។</p>
        <p><b>ថ្ងៃច័ន្ទ ដល់ថ្ងៃសៅរ៍</b></p>
        <ul class="contract-list">
          <li>ពេលព្រឹក៖ ពីម៉ោង ៨:០០ នាទីព្រឹក ដល់ម៉ោង ១២:០០ នាទី</li>
          <li>ពេលរសៀល៖ ពីម៉ោង ២:០០ នាទីរសៀល ដល់ម៉ោង ៦:០០ នាទី</li>
          <li>ពេលសម្រាកពីម៉ោង ១២:០១នាទី ដល់ម៉ោង ១:៥៩ រសៀល</li>
        </ul>
        <p class="no-indent">ក្រុមហ៊ុនរក្សាសិទ្ធិក្នុងការប្តូរវេន <b>និយោជិត</b> ទៅកាន់ម៉ោងការងារណាមួយផ្សេងទៀត ដោយស្របតាមប្រភេទការងាររបស់ក្រុមហ៊ុន។</p>
        <p><b>៤.២ និយោជិត</b></p>
        <p class="no-indent">អាចនឹងតម្រូវឱ្យធ្វើការបន្ថែមម៉ោងដោយស្ម័គ្រចិត្ត នៅពេលដែលមានកិច្ចការចាំបាច់ និងការងារបន្ទាន់មួយរបស់ក្រុមហ៊ុន ដែលពាក់ព័ន្ធទៅនឹងការទទួលខុសត្រូវខ្លួន។</p>
        <p><b>៤.៣ ការឈប់សម្រាក់ប្រចាំសប្ដាហ៍ (Day-off)៖</b></p>
        <ul class="contract-list">
          <li>ថ្ងៃអាទិត្យ ក្នុងអំឡុងពេលថ្ងៃឈប់សម្រាក <b>និយោជិត</b>ទាំងអស់ត្រូវអាចទាក់ទងបាន។</li>
        </ul>
        <p><b>៤.៤ ការឈប់សម្រាក់ពិសេស (Special Leave)</b></p>
        <ul class="contract-list">
          <li>ការឈប់សម្រាកពិសេសមានរយៈពេល ៧ (ថ្ងៃ) បន្ទាប់ពីបានបំរើការងារបានរយៈពេល ១(ឆ្នាំ)។</li>
          <li>ការឈប់សម្រាកពិសេសគឺសំដៅលើការ រៀបអាពាហ៍ពិពាហ៍ របស់<b>និយោជិត</b>ខ្លួនឯងតែប៉ុណ្ណោះ។ ហើយ<b>និយោជិត</b>ម្នាក់ត្រូវបានអនុញ្ញាតច្បាប់រៀបអាពាហ៍ពិពាហ៍ បានតែម្ដងតែប៉ុណ្ណោះសម្រាប់រយៈពេលធ្វើការជូនក្រុមហ៊ុន (ត្រូវដាក់លិខិតមុនមួយខែ)។ ការឈប់សម្រាក់ពិសេសការទទួលមរណៈភាពប្រើប្រាស់បានចំពោះតែសាច់ញាតិបង្កើត (ឧទាហរណ៍ យាយតាបង្កើត ឪពុកម្ដាយ ឬក៏បងប្អូនគ្នាបង្កើត)។</li>
        </ul>
        <p><b>៤.៥ បិតុភាព (Paternity Leave)</b></p>
        <ul class="contract-list">
          <li>បន្ទាប់ពីបានចូលបំរើការជាមួយក្រុមហ៊ុនបានរយៈពេល ១ (មួយ) ឆ្នាំ និយោជិតជាបុរសគឺត្រូវបានអនុញ្ញាតឱ្យដាក់ច្បាប់សម្រាកបិតុភាព ច្រើនបំផុត ១ (មួយ) ដង បន្ទាប់ពី ៣៦ (សាមសិបប្រាំមួយ) ខែ ឬ ៣ (បី) ឆ្នាំ បន្ទាប់ពីប្រពន្ធសម្រាលកូនរួច។</li>
          <li>ការសម្រាកបិតុភាពមានរយៈពេល ៧ (ប្រាំពីរ) ថ្ងៃ ។ (សម្រាប់បុរសនៅពេលប្រពន្ធសម្រាលកូន)</li>
          <li>ទម្រង់សុំច្បាប់សម្រាកត្រូវដាក់ស្នើអោយបានមុន ១ (មួយ) ខែ ហើយបន្ទាប់ពីប្រពន្ធឆ្លងទន្លេរួចនិយោជិតត្រូវផ្តល់ សំបុត្រកំណើតកូន ច្បាប់ថតចម្លង មួយច្បាប់ជូនក្រុមហ៊ុនសម្រាប់ការទទួលបានអត្ថប្រយោជន៍របស់ខ្លួន (អនុវត្តតាមមាត្រា១៧១ នៃច្បាប់ស្តីពីការងារ)។</li>
        </ul>
        <p><b>ក. សម្រាប់ការងារជំនាញដោយឡែក</b></p>
        <p>នោះពេលវេលា និងថ្ងៃឈប់សម្រាក និងត្រូវអនុវត្តន៍ដោយឡែកទៅតាមភារៈកិច្ចជាក់ស្ដែងនិងមានការឯកភាពរវាងនិយោជក និងនិយោជិត ឧទាហរណ៍ ៖ មុខងារបើកបរយានយន្ត។ល។ និងមានកិច្ចសន្យាដោយឡែកផ្អែកតាមមុខជំនាញនីមួយៗមុននិងអនុវត្តការងារ។</p>

        <h3 class="article-heading"><span class="article-prefix">ប្រការ៥</span> : រយៈពេលការបញ្ចប់កិច្ចសន្យាការងារ</h3>
        <p><b>៥.១</b> នៅពេលដែល<b>និយោជិត</b>ចង់ដាក់លិខិតលាឈប់<b>និយោជិត</b>ត្រូវជូនដំណឹងជាលាយលក្ខអក្សរមកកាន់<b>និយោជក</b>ចំនួន ៣០ ថ្ងៃ (សាមសិប) ថ្ងៃមុន។</p>
        <p><b>៥.២ និយោជក</b> អាចបញ្ចប់កិច្ចសន្យាការងារជាមួយ<b>និយោជិត</b>មុនរយៈពេល ០៦ខែ តាមរយៈការជូនដំណឹងមុនជាលាយលក្ខអក្សរចំនួន ៣០ថ្ងៃ (សាមសិប) ថ្ងៃមុន ប្រសិនបើ<b>និយោជិត</b>មិនមានសមត្ថភាពសមស្របតាមការរំពឹងទុក។ ការបញ្ចប់កិច្ចសន្យានេះ មិនតម្រូវឱ្យ<b>និយោជក</b>សងទឹកប្រាក់ណាមួយដល់<b>និយោជិត</b>ឡើយ។</p>
        <p><b>៥.៣ និយោជក</b> អាចបញ្ចប់កិច្ចសន្យានេះបានដោយឯកតោភាគី និងមិនចាំបាច់គោរពកាតព្វកិច្ចឱ្យដំណឹងជាមុនក្នុងករណីដូចតទៅ៖</p>
        <ul class="contract-list">
          <li>ការលួច ការក្លែងបន្លំ ការគៃបំបាត់ បោកប្រាស់ ។</li>
          <li>ការកើតជំងឺរុំារ៉ៃ ឬរោគឆ្លងដែលធ្វើឱ្យ<b>និយោជិត</b> មិនអាចបំពេញភារកិច្ចរបស់ខ្លួនតាមលក្ខណៈមួយ ដែលមានសុវត្ថិភាពដល់ <b>និយោជក</b> និង<b>និយោជិត</b> ដទៃទៀត ។</li>
          <li>ការប្រើព័ត៌មានមិនត្រឹមត្រូវដើម្បីទទួលបានការងារ ។</li>
          <li>អំពើក្លែងបន្លំក្នុងពេលចុះកិច្ចសន្យា (ការបង្ហាញលិខិត ស្នាមក្លែងក្លាយ ឬក្នុងពេលកំពុងប្រតិបត្តិកិច្ចសន្យា) ការមិនព្រមប្រតិបត្តិតាម “ <b>ខ</b> ” នៃកិច្ចសន្យាការងារ ។</li>
          <li>ការផ្សព្វផ្សាយព័ត៌មានសម្ងាត់របស់ <b>និយោជក</b> ឬប្រព្រឹត្តអំពើណាមួយដែលធ្វើឱ្យខូចខាតយ៉ាងធ្ងន់ធ្ងរដល់កេរ្ដិ៍ឈ្មោះ ឬអាជីវកម្មរបស់ <b>និយោជក</b> ។</li>
          <li>ការបង្កឲ្យមានការខូចខាត ឬគ្រោះថ្នាក់ដល់ទ្រព្យសម្បត្តិរបស់ <b>និយោជក</b> ដោយចេតនា ឬការធ្វេសប្រហែស ការមិនប្រុងប្រយ័ត្ន ឬការខ្ជីខ្ជា ។</li>
          <li>ការកំហែងគំរាម ជេរប្រមាថ វាយដំ <b>និយោជក</b> ឬ<b>និយោជិត</b> ផ្សេងទៀត ។</li>
          <li>ការញុះញង់ <b>និយោជិត</b> ឯទៀតឱ្យប្រព្រឹត្តកំហុសធ្ងន់ ។</li>
          <li>ការឃោសនាសកម្មភាព ឬបាតុកម្មនយោបាយក្នុងក្រុមហ៊ុន ។</li>
          <li>ករណីដែល <b>និយោជិត</b> ត្រូវបានតុលាការផ្ដន្ទាទោសដាក់ពន្ធនាគារពី បទឧក្រិដ្ឋ និងបទមជ្ឈិម ។</li>
          <li>ការប្រព្រឹត្តបទល្មើសធ្ងន់ធ្ងរផ្សេងទៀតណាមួយដូចមានចែងនៅក្នុងច្បាប់ការងារ ។</li>
        </ul>

        <h3 class="article-heading"><span class="article-prefix">ប្រការ ៦</span> : ភារកិច្ចរបស់និយោជិត</h3>
        <ul class="contract-list">
          <li><b>និយោជិត</b> ត្រូវមានកាតព្វកិច្ចបំពេញភារកិច្ចដែល<b>និយោជក</b>ប្រគល់ជូនទាំងអស់ដោយយកចិត្តទុកដាក់ខ្ពស់។ <b>និយោជិត</b> ត្រូវខិតខំការពារផលប្រយោជន៍ និងទ្រព្យសម្បត្តិរបស់ <b>និយោជក</b> ទៅតាមការយល់ដឹង និងសមត្ថភាពរបស់ខ្លួន ។</li>
          <li><b>និយោជិត</b> ត្រូវរក្សាការសម្ងាត់ចំពោះព័ត៌មានទាំងអស់របស់<b>និយោជក</b> និងអង្គភាពពាក់ព័ន្ធទាំងនៅក្នុងពេលបំពេញការងារ និងទាំងក្នុងពេលអនាគតដោយមិនកំណត់ពេល ។ <b>និយោជិត</b> ត្រូវហាមជាដាច់ខាត មិនឲ្យផ្ដល់ព័ត៌មានណាមួយ អំពី <b>និយោជក</b> ឬអង្គភាពពាក់ព័ន្ធរបស់ <b>និយោជក</b> ទៅឱ្យភាគីទីបីឡើយ ប្រសិនបើពុំមានការអនុញ្ញាតយ៉ាងច្បាស់លាស់ពី <b>និយោជក</b> ។</li>
          <li><b>និយោជិត</b> ត្រូវធានា និងសន្យាមិនលួចទ្រព្យសម្បត្តិ ក្លែងបន្លំឯកសារ បោកប្រាស់ ឬទទួលប្រាក់ជំនូនណាមួយដើម្បីប្រើឧបាយកលទុច្ចរិត គៃបំបាត់ មូលនិធិ តម្លៃ ឬទ្រព្យសម្បត្តិអ្វីមួយ ឬអត្ថប្រយោជន៍ណាមួយដើម្បីកេងយកផលប្រយោជន៍ខ្លួន ឬតតិយជន ឬក្នុងគោលបំណងធ្វើឲ្យខូចខាតដល់ <b>និយោជក</b>។</li>
          <li>ក្នុងករណីថ្ងៃក្រោយរកឃើញថា <b>និយោជិត</b> បានប្រព្រឹត្តកំហុសដោយទុច្ចរិតដូចការអះអាង ខាងលើនេះ <b>និយោជិត</b> ត្រូវទទួលខុសត្រូវចំពោះមុខច្បាប់ និងសងការខូចខាតទាំងអស់ជូន <b>និយោជក</b> ។</li>
          <li><b>និយោជិត</b> ត្រូវគោរពទៅតាមច្បាប់ និងបទបញ្ញត្តិនានារបស់ក្រុមហ៊ុន ដូចជាវិន័យ និងគោលនយោបាយនានារបស់ក្រុមហ៊ុន។ ក្នុងករណីមានការបំពានវិន័យណាមួយ <b>និយោជិត</b>នឹងត្រូវទទួលខុសត្រូវ ទាំងស្រុងចំពោះក្រុមហ៊ុន និងចំពោះមុខច្បាប់។</li>
          <li><b>និយោជិត</b> ត្រូវមានការទទួលខុសត្រូវលើ ការការពារផលប្រយោជន៍នានា និងកេរ្តិ៍ឈ្មោះរបស់ក្រុមហ៊ុន ដូចជាការគោរពតាមវិន័យ និងបទបញ្ជានានា និងការរក្សាព័ត៌មានសម្ងាត់តែមិនកំណត់ រួមមាន ការគ្រប់គ្រងការលក់ ម៉ាឃីតធីង ហិរញ្ញវត្ថុ ការងារបច្ចេកទេស រដ្ឋបាល និងធនធានមនុស្សរបស់ក្រុមហ៊ុន។</li>
          <li><b>និយោជិត</b> ត្រូវទទួលខុសត្រូវលើការអនុវត្តកាតព្វកិច្ចការងារស្នូលរបស់ខ្លួន តាមការចាត់ចែងក៏ដូចជាផែនការដូចបានរៀបរាប់ក្នុងទម្រង់ពិពណ៌នាការងារ និងលទ្ធផលរំពឹងទុក ត្រូវអនុវត្តតាមផែនការប្រតិបត្តិ និងផែនការយុទ្ធសាស្ត្រប្រចាំឆ្នាំ ដែលដាក់ចេញឡើងដោយថ្នាក់គ្រប់គ្រង ជាមួយនឹងការណែនាំយ៉ាងដិតដល់ពីអ្នកគ្រប់គ្រងផ្ទាល់របស់ខ្លួន។</li>
        </ul>

        <h3 class="article-heading"><span class="article-prefix">ប្រការ ៧</span> : ការរក្សាការសម្ងាត់ និងការបិទបាំងព័ត៌មាន</h3>
        <ul class="contract-list">
          <li><b>និយោជិត</b> យល់ព្រមថា បើគ្មានការអនុញ្ញាតជាលាយលក្ខណ៍អក្សរពីក្រុមហ៊ុនជាមុន ទោះជាក្នុងកំឡុងពេលធ្វើការឲ្យក្រុមហ៊ុន ឬបន្ទាប់ពីបានបញ្ចប់កិច្ចសន្យាការងារពីក្រុមហ៊ុនទៅហើយក៏ដោយ នោះ<b>និយោជិត</b>មិនអាចប្រើប្រាស់ និងលាតត្រដាងព័ត៌មានសម្ងាត់ក្រុមហ៊ុន ទោះដោយផ្ទាល់ ឬប្រយោល (ដូចបានកំណត់ខាងក្រោម) សម្រាប់គោលបំណងផ្ទាល់ខ្លួន បោះពុម្ពផ្សាយ លាតត្រដាង ឬចែករំលែកព័ត៌មានសម្ងាត់នោះ ឬផ្នែកណាមួយនៃព័ត៌មាននោះ ទៅតាមវិធីសាស្ត្រណាមួយ ទៅកាន់បុគ្គល ក្រុមហ៊ុន ស្ថាប័ន អង្គភាព និយោជក ឬសមាគមន៍ណាមួយ មិនថាដោយមូលហេតុណាក៏ដោយ បើទោះណាជា<b>និយោជិត</b>គ្នាឯងក៏ដោយ។</li>
          <li><b>និយោជិត</b>យល់ព្រមថា ករណីមានតុលាការ ភ្នាក់ងារអនុវត្តច្បាប់ ឬទីភ្នាក់ងាររដ្ឋាភិបាលតម្រូវឱ្យ<b>និយោជិត</b>លាតត្រដាងព័ត៌មានសម្ងាត់ទាំងនោះ <b>និយោជិត</b>គួរជូនដំណឹងដល់ក្រុមហ៊ុន ហើយ<b>និយោជិត</b>គួរទទួលយកនូវជំហាននានាដែលមានហេតុផលសមស្រប ដើម្បីការពារការលាតត្រដាងព័ត៌មានសម្ងាត់ទាំងនោះ រហូតដល់ក្រុមហ៊ុនត្រូវបានស្នើឱ្យប្រាប់ពីការលាតត្រដាងនោះ ហើយក្រុមហ៊ុនបានមានឱកាសឆ្លើយតបទៅតុលាការ ឬភ្នាក់ងារទាំងនោះផងដែរ។</li>
          <li>សម្រាប់គោលបំណងនៃកិច្ចសន្យានេះ “<b>ការរក្សាការសម្ងាត់ និងសុវត្ថិភាពព័ត៌មាន</b>” មានន័យថា ព័ត៌មានណាមួយ ឬទាំងអស់ ដែលពីមុនៗមកមិនទាន់បានផ្សាយចេញដោយក្រុមហ៊ុនខ្លួនឯងក្តី ឬដោយអង្គភាព ឬក្រុមហ៊ុនចំណុះដោយផ្ទាល់ ឬដោយប្រយោលណាមួយក្តី ដែលត្រូវបានទទួល ឬអនុញ្ញាតឱ្យលាតត្រដាងទៅដល់<b>និយោជិត</b> ក្នុងកំឡុងពេល ឬកើតចេញឡើងក្នុងពេលធ្វើការងាររបស់<b>និយោជិត</b>ឱ្យក្រុមហ៊ុន រួមមានដោយមិនកំណត់ដូចជា៖ ព័ត៌មានផ្ទៃក្នុងណាមួយសំដៅលើប្រធានផ្នែក/នាយកដ្ឋានរបស់ក្រុមហ៊ុន <b>និយោជិត</b> អតិថិជន ឧបករណ៍សម្ភារៈ ដំណើរការ ខ្ទង់ចំណាយ តម្លៃប្រតិបត្តិការ និងរូបមន្តផ្សេងៗ យុទ្ធសាស្ត្រមិនថាពីមុន បច្ចុប្បន្ន ឬអនាគត ក៏ដូចជាចំណេះដឹង និងទិន្នន័យដែលទាក់ទងទៅនឹងកំណត់ត្រារបស់ក្រុមហ៊ុន ផែនការអាជីវកម្ម ផែនការប្រតិបត្តិ និងយុទ្ធសាស្ត្រ ព័ត៌មានផ្នែកលក់ ផ្នែកទីផ្សារ និងរបាយការណ៍ហិរញ្ញវត្ថុ ដែលបានបង្កើតឡើងជាកម្មសិទ្ធិដោយត្រួតពិនិត្យដោយ ឬបានមកដោយក្រុមហ៊ុន។</li>
        </ul>

        <h3 class="article-heading"><span class="article-prefix">ប្រការ ៨</span> : ការដោះស្រាយវិវាទ</h3>
        <p>ក្នុងករណីមានវិវាទកើតឡើងដោយសារការអនុវត្តកិច្ចសន្យានេះ ភាគីទាំងពីរបានព្រមព្រៀងគ្នា ដោះស្រាយ<b>ដោយការចរចា និងការយោគយល់គ្នារវាងភាគីទាំងពីរ</b> ប៉ុន្តែប្រសិនបើការដោះស្រាយមិនទទួលបានជោគជ័យ នោះភាគីទាំងពីរនឹងដាក់វិវាទជូនទៅតុលាការដែលមានសមត្ថកិច្ចនៅក្នុងព្រះរាជាណាចក្រកម្ពុជា ។</p>

        <h3 class="article-heading"><span class="article-prefix">ប្រការ ៩</span> : ប្រធានស័ក្ដិ</h3>
        <p><b>និយោជក</b> មិនទទួលខុសត្រូវចំពោះ<b>និយោជិត</b>ឡើយ ប្រសិនបើការខកខាន ឬការពន្យារ ការបំពេញ កាតព្វកិច្ចរបស់ខ្លួនក្រោមកិច្ចសន្យាការងារនេះ កើតឡើងដោយសារព្រឹត្តិការណ៍ធម្មជាតិ ទឹកជំនន់ ខ្យល់ព្យុះ អគ្គីភ័យ សង្រ្គាម អស្ថេរភាពនយោបាយ ការលួចប្លន់ ជំងឺរាតត្បាត ក្រុមហ៊ុនក្ស័យធន ឬអំពើផ្សេងទៀត ក្រៅពីការគ្រប់គ្រងរបស់ <b>និយោជក</b> ។</p>

        <h3 class="article-heading"><span class="article-prefix">ប្រការ ១០</span> : កិច្ចសន្យាទាំងមូល</h3>
        <p>គ្មានសេចក្ដីកែប្រែលើកិច្ចសន្យាការងារណាមួយ ត្រូវដាក់ឱ្យជាប់កាតព្វកិច្ចឡើយ លើកលែងតែសេចក្ដីកែប្រែនោះធ្វើឡើងជាលាយលក្ខណ៍អក្សរ និងមានចុះហត្ថលេខាដោយភាគីទាំងពីរ ។ ភាគីទាំងពីរ <b>បានអានយល់អំពីខ្លឹមសារ និងយល់ព្រមគោរពតាម កាតព្វកិច្ចនៃកិច្ចសន្យានេះទាំងស្រុង</b> ។ ករណីមានភាគីណាមួយ មិនគោរពតាមប្រការនៃកិច្ចសន្យានេះ ត្រូវសងការខូចខាតគ្រប់យ៉ាងដែលបណ្ដាលមកពីកំហុសរបស់ខ្លួន និងត្រូវទទួលខុសត្រូវតាម<b>ច្បាប់នៃព្រះរាជាណាចក្រកម្ពុជាជាធរមាន</b> ។</p>

        <h3 class="article-heading"><span class="article-prefix">ប្រការ ១១</span> : ភាសា និងការរក្សាទុកកិច្ចសន្យា</h3>
        <p>កិច្ចសន្យានេះធ្វើជា <b>ភាសាខ្មែរ ចំនួន ០២(មួយ)ច្បាប់</b> ០១សម្រាប់តំកល់ទុកនៅ <b>និយោជក</b> ០១សម្រាប់តំកល់ទុកនៅ <b>និយោជិត</b>។</p>

        <h3 class="article-heading"><span class="article-prefix">ប្រការ១២</span> : ប្រសិទ្ធភាពនៃកិច្ចសន្យា</h3>
        <p>ភាគីទាំងពីរនៃកិច្ចសន្យានេះបានយល់ព្រម <b>ចុះហត្ថលេខា ឬផ្ដិតមេដៃ</b> ទុកជាភស្តុតាង។ កិច្ចសន្យានេះមានអានុភាពអនុវត្តចាប់ពីថ្ងៃចុះកិច្ចសន្យានេះតទៅ។</p>

        <div class="signature-section">
          <div class="signature-box">
            <div class="role">ជ.អគ្គនាយកក្រុមហ៊ុន<br>ភាគី និយោជក</div>
            <div class="signature-space"></div>
            <div class="meta">
              <div>ឈ្មោះ៖ <b>ឈឹម ទិត្យរិទ្ធី</b></div>
              <div>ថ្ងៃទី.......ខែ.....ឆ្នាំ២០.....</div>
            </div>
          </div>

          <div class="signature-box">
            <div class="role">ហត្ថលេខា ឬស្នាមមេដៃ<br>ភាគី និយោជិត</div>
            <div class="signature-space"></div>
            <div class="meta">
              <div>ឈ្មោះ៖ <b>${data.khmerName}</b></div>
              <div>ថ្ងៃទី.......ខែ.....ឆ្នាំ២០.....</div>
            </div>
          </div>

          <div class="signature-box">
            <div class="role">រដ្ឋបាលផ្នែករថយន្ត</div>
            <div class="signature-space"></div>
            <div class="meta">
              <div>ឈ្មោះ៖ <b>កុយ គ្រីត</b></div>
              <div>ថ្ងៃទី.......ខែ.....ឆ្នាំ២០.....</div>
            </div>
          </div>
        </div>
      </div>
    `;
  }

  function printHtmlDocument(html) {
    const printWindow = window.open('', '_blank');
    if (printWindow) {
      printWindow.document.open();
      printWindow.document.write(html);
      printWindow.document.close();
      printWindow.addEventListener('load', () => {
        const fontsReady = printWindow.document.fonts?.ready || Promise.resolve();
        fontsReady.catch(() => {});
      });
      return;
    }

    // Fallback ដោយស្វ័យប្រវត្តិតាមរយៈ Hidden Iframe ប្រសិនបើ Browser បិទ Popup
    const iframe = document.createElement('iframe');
    iframe.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;';
    document.body.appendChild(iframe);

    const doc = iframe.contentWindow && iframe.contentWindow.document;
    if (!doc) {
      document.body.removeChild(iframe);
      toast('❌ មិនអាចបើកផ្ទាំងបោះពុម្ពបានទេ', 'error');
      return;
    }

    doc.open();
    doc.write(html);
    doc.close();

    iframe.onload = () => {
      const fontsReady = doc.fonts?.ready || Promise.resolve();
      fontsReady.finally(() => {
        iframe.contentWindow.focus();
        iframe.contentWindow.print();
        setTimeout(() => iframe.remove(), 1000);
      });
    };
  }

 const salary = parseFloat(emp.base_salary || 0);
  const safeSalary = Number.isFinite(salary) ? salary : 0;
  const age = calculateExactAge(emp.date_of_birth);
  const rawName = emp.full_name || `${emp.first_name || ''} ${emp.last_name || ''}`.trim();

  // ✅ កាត់យកតែឈ្មោះភាសាខ្មែរសុទ្ធ
  const khmerMatches = String(rawName || '').match(/[\u1780-\u17FF\u200B]+/g);
  const khmerOnlyName = khmerMatches && khmerMatches.length > 0 ? khmerMatches.join(' ') : rawName;

  // ✅ ទាញយកមុខតំណែង (ការពារកុំឱ្យចេញ undefined)
  const posObj = (DB.positions || []).find(p => String(p.id) === String(emp.position_id));
  const resolvedPosName = posObj
    ? (typeof locTitle === 'function' ? locTitle(posObj) : (posObj.title_km || posObj.title || posObj.title_en))
    : (typeof getPosName === 'function' ? getPosName(emp.position_id) : '');
  const finalPosName = (resolvedPosName && resolvedPosName !== '-')
    ? resolvedPosName
    : (emp.position_name || emp.position || '........................................');

  const data = {
    fullName: escapeHtml(rawName || '........................................'),
    khmerName: escapeHtml(khmerOnlyName || '........................'),
    positionName: escapeHtml(finalPosName),
    genderKh: emp.gender === 'M' ? 'ប្រុស' : 'ស្រី',
    ageKh: age !== null ? toKhmerNum(age) : '....',
    nationalId: escapeHtml(emp.national_id ? toKhmerNum(emp.national_id) : '........................'),
    address: escapeHtml(
      emp.current_address ||
      'ភូមិ......................ឃុំ......................ស្រុក......................ខេត្ត......................'
    ),
    salaryFormatted: safeSalary.toFixed(2),
    salaryWords: escapeHtml(
      typeof numberToKhmerWords === 'function' ? numberToKhmerWords(safeSalary) : ''
    ),
    companyLogo: DB.settings?.companyLogo || '',
    dates: computeContractDates(emp.hire_date)
  };

  const html = `<!DOCTYPE html>
<html lang="km">
<head>
  <meta charset="UTF-8">
  <title>កិច្ចសន្យាការងារ - ${data.fullName}</title>
  <link href="https://fonts.googleapis.com/css2?family=Moul&family=Siemreap&display=swap" rel="stylesheet">
  <style>${getContractStyles()}</style>
</head>
<body>
  ${buildCoverPageHtml(data)}
  ${buildContractBodyHtml(data)}
  <div class="no-print">
    <button onclick="window.print()" class="btn-print">🖨️ បោះពុម្ព / Save as PDF</button>
    <button onclick="window.close()" class="btn-close">✖️ បិទ</button>
  </div>
</body>
</html>`;

  printHtmlDocument(html);
}


// ✅ Function បំប្លែងលេខទៅជាអក្សរខ្មែរ (តាមវេយ្យាករណ៍ខ្មែរត្រឹមត្រូវ)
function numberToKhmerWords(num) {
  const khmerNumbers = ['សូន្យ', 'មួយ', 'ពីរ', 'បី', 'បួន', 'ប្រាំ', 'ប្រាំមួយ', 'ប្រាំពីរ', 'ប្រាំបី', 'ប្រាំបួន'];
  const khmerUnits = ['', 'ដប់', 'រយ', 'ពាន់', 'ម៉ឺន', 'សែន', 'លាន'];

  // មុខងារជំនួយសម្រាប់បំប្លែងលេខ ១ ដល់ ៩៩
  function convertTwoDigits(n) {
    if (n < 10) return khmerNumbers[n];
    if (n === 10) return 'ដប់';
    if (n < 20) return 'ដប់' + khmerNumbers[n % 10];
    if (n === 20) return 'ម្ភៃ';
    if (n < 30) return 'ម្ភៃ' + khmerNumbers[n % 10];
    if (n === 30) return 'សាមសិប';
    if (n < 40) return 'សាមសិប' + khmerNumbers[n % 10];
    if (n === 40) return 'សែសិប';
    if (n < 50) return 'សែសិប' + khmerNumbers[n % 10];
    if (n === 50) return 'ហាសិប';
    if (n < 60) return 'ហាសិប' + khmerNumbers[n % 10];
    if (n === 60) return 'ហុកសិប';
    if (n < 70) return 'ហុកសិប' + khmerNumbers[n % 10];
    if (n === 70) return 'ចិតសិប';
    if (n < 80) return 'ចិតសិប' + khmerNumbers[n % 10];
    if (n === 80) return 'ប៉ែតសិប';
    if (n < 90) return 'ប៉ែតសិប' + khmerNumbers[n % 10];
    if (n === 90) return 'កៅសិប';
    if (n < 100) return 'កៅសិប' + khmerNumbers[n % 10];
    return '';
  }

  // មុខងារសម្រាប់បំប្លែងលេខ ១០០ ឡើងទៅ
  function convertHundreds(n) {
    if (n === 0) return '';
    let result = '';
    
    // រយ
    if (n >= 100) {
      const hundreds = Math.floor(n / 100);
      result += khmerNumbers[hundreds] + 'រយ';
      n %= 100;
    }
    
    // ដប់ និង ខ្ទង់រាយ
    if (n > 0) {
      if (result !== '') {
        result += convertTwoDigits(n); // ភ្ជាប់ដោយគ្មានចន្លោះ
      } else {
        result += convertTwoDigits(n);
      }
    }
    
    return result;
  }

  // មុខងារបំប្លែងលេខធំៗ
  function convertNumber(n) {
    if (n === 0) return 'សូន្យ';
    let result = '';
    
    if (n >= 1000000) {
      const millions = Math.floor(n / 1000000);
      result += convertHundreds(millions) + 'លាន';
      n %= 1000000;
    }
    
    if (n >= 1000) {
      const thousands = Math.floor(n / 1000);
      result += convertHundreds(thousands) + 'ពាន់';
      n %= 1000;
    }
    
    if (n > 0) {
      result += convertHundreds(n);
    }
    
    return result;
  }

  const dollars = Math.floor(num);
  const cents = Math.round((num - dollars) * 100);
  
  let result = convertNumber(dollars) + 'ដុល្លារអាមេរិក';
  
  if (cents > 0) {
    result += ' និង ' + convertNumber(cents) + 'សេន';
  } else {
    result += 'គត់';
  }
  
  return result;
}
// =====================================================
// ✅ EMPLOYEE PROFILE PDF (Fixed QR, Barcode, Info Layout)
// =====================================================
function printProfilePDF(id) {
  const e = DB.employees.find(x => x.id === id);
  if (!e) {
    toast('❌ រកមិនឃើញបុគ្គលិក', 'error');
    return;
  }
  
  const printWindow = window.open('', '_blank');
  if (!printWindow) {
    toast('❌ Browser បិទ Popup', 'error');
    return;
  }
  
  // ✅ QR Code - បង្កើតជា SVG ក្នុង Browser (មិនត្រូវការ API)
  const qrData = `${e.employee_id || e.code}|${e.full_name}|${e.phone || ''}|${e.department_id || ''}`;
  const qrSvg = generateQRCodeSVG(qrData, 100);
  
  // ✅ Barcode - បង្កើតជា SVG ក្នុង Browser
  const barcodeData = e.employee_id || e.code || 'EMP0001';
  const barcodeSvg = generateBarcodeSVG(barcodeData, 180, 40);
  
  // ✅ Education Rows
  const educationRows = (e.education || []).length ? (e.education || []).map(ed => `
    <div class="list-item">
      <div class="list-item-title">${ed.degree || '-'} - ${ed.field || '-'}</div>
      <div class="list-item-sub">${ed.school || '-'} · ${ed.year || '-'}</div>
    </div>
  `).join('') : '<div class="empty-text">មិនមាន</div>';
  
  // ✅ Skills
  const skillsList = (e.skills || []).length 
    ? (e.skills || []).map(s => `<span class="skill-chip">${s}</span>`).join('')
    : '<div class="empty-text">មិនមាន</div>';
  
  // ✅ Employment History
  const historyRows = (e.employment_history || []).length ? (e.employment_history || []).map(h => `
    <div class="list-item">
      <div class="list-item-title">${h.position || '-'}</div>
      <div class="list-item-sub">${h.company || '-'} · ${h.from || '-'} → ${h.to || '-'}</div>
    </div>
  `).join('') : '<div class="empty-text">មិនមាន</div>';
  
  // ✅ Documents
  const docsRows = (e.documents || []).length ? (e.documents || []).map(d => `
    <div class="list-item">
      <div class="list-item-title">📄 ${d.name || '-'}</div>
      <div class="list-item-sub">${d.size || ''} · ${d.category || 'other'}</div>
    </div>
  `).join('') : '<div class="empty-text">មិនមាន</div>';
  
  // ✅ Insurances
  const insuranceRows = (e.insurances || []).length ? (e.insurances || []).map(i => `
    <div class="list-item">
      <div class="list-item-title">🛡️ ${i.type || '-'}</div>
      <div class="list-item-sub">${i.card_no || '-'} · ${i.status || '-'}</div>
    </div>
  `).join('') : '<div class="empty-text">មិនមាន</div>';
  
  const html = `
    <!DOCTYPE html>
    <html lang="km">
    <head>
      <meta charset="UTF-8">
      <title>Employee Profile - ${e.full_name}</title>
      <link href="https://fonts.googleapis.com/css2?family=Moul&family=Siemreap&display=swap" rel="stylesheet">
      <style>
        @page { size: A4 portrait; margin: 10mm; }
        * { box-sizing: border-box; }
        body {
          font-family: 'Siemreap', sans-serif;
          margin: 0; padding: 15px;
          color: #1e293b; font-size: 11px;
        }
        
        /* ✅ Header */
        .header {
          display: flex; justify-content: space-between;
          align-items: flex-start; margin-bottom: 12px;
          padding-bottom: 10px; border-bottom: 2px solid #1e40af;
          min-height: 90px;
        }
        .header-left {
          display: flex; flex-direction: column;
          align-items: center; text-align: center; width: 220px;
        }
        .logo-box {
          width: 65px; height: 65px;
          display: flex; align-items: center; justify-content: center;
          margin-bottom: 5px;
        }
        .logo-box img { width: 100%; height: 100%; object-fit: contain; }
        .company-info { text-align: center; width: 100%; }
        
        .company-name-kh {
          font-family: 'Moul', serif; font-size: 11px;
          color: #1e40af; margin: 0; line-height: 1.5; white-space: nowrap;
        }
        .company-name-en {
          font-family: 'Moul', serif; font-size: 9px;
          color: #1e40af; margin: 3px 0 0; white-space: nowrap;
        }
        .header-right {
          text-align: center; font-family: 'Moul', serif;
          font-size: 12px; line-height: 1.8;
          color: #1e40af; padding-top: 6px;
        }
        
        /* ✅ Title */
        .title {
          font-family: 'Moul', serif; font-size: 16px;
          margin: 12px 0 3px; text-align: center; color: #1e40af;
        }
        .subtitle {
          font-family: 'Moul', serif; font-size: 11px;
          margin: 0 0 15px; text-align: center; color: #1e40af;
        }
        
        /* ✅ Profile Header */
        .profile-header {
          display: flex; gap: 15px;
          background: linear-gradient(135deg, #eff6ff, #dbeafe);
          padding: 15px; border-radius: 10px;
          margin-bottom: 15px;
          border: 1px solid #bfdbfe;
          align-items: center;
        }
        .profile-photo {
          width: 90px; height: 90px;
          border-radius: 50%; overflow: hidden;
          border: 3px solid white;
          box-shadow: 0 3px 10px rgba(0,0,0,0.15);
          flex-shrink: 0;
        }
        .profile-photo img { width: 100%; height: 100%; object-fit: cover; }
        .avatar-placeholder {
          width: 100%; height: 100%;
          background: linear-gradient(135deg, #3b82f6, #8b5cf6);
          color: white;
          display: flex; align-items: center; justify-content: center;
          font-size: 36px; font-weight: bold;
          font-family: 'Moul', serif;
        }
        .profile-info { flex: 1; min-width: 0; }
        
        .profile-name {
          font-family: 'Moul', serif; font-size: 18px;
          color: #1e293b; margin: 0 0 5px;
        }
        .profile-id {
          font-family: 'Siemreap', sans-serif; font-size: 12px;
          color: #16a34a; margin: 0 0 2px; font-weight: 600;
        }
        .profile-code {
          font-family: 'Siemreap', sans-serif; font-size: 12px;
          color: #2563eb; margin: 0 0 8px; font-weight: 600;
        }
        .profile-badges { display: flex; gap: 6px; flex-wrap: wrap; margin-top: 6px; }
        .badge {
          display: inline-block;
          padding: 3px 10px; border-radius: 999px;
          font-size: 10px; font-weight: 600;
          font-family: 'Siemreap', sans-serif;
        }
        .badge-green { background: #dcfce7; color: #166534; }
        .badge-blue { background: #dbeafe; color: #1e40af; }
        .badge-purple { background: #ede9fe; color: #5b21b6; }
        .badge-yellow { background: #fef3c7; color: #92400e; }
        
        /* ✅ QR + Barcode */
        .profile-codes {
          display: flex; flex-direction: column;
          align-items: center; gap: 8px;
          flex-shrink: 0;
        }
        .qr-box {
          width: 95px; height: 95px;
          background: white; padding: 4px;
          border-radius: 6px;
          border: 1px solid #cbd5e1;
          display: flex; align-items: center; justify-content: center;
        }
        .qr-box svg { width: 100%; height: 100%; }
        .barcode-box {
          background: white; padding: 3px 6px;
          border-radius: 4px;
          border: 1px solid #cbd5e1;
          width: 180px;
          text-align: center;
        }
        .barcode-box svg { width: 100%; height: 35px; }
        .barcode-label {
          font-size: 8px;
          color: #64748b;
          margin-top: 1px;
          font-family: 'Siemreap', sans-serif;
        }
        
        /* ✅ Section Grid */
        .section-grid {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 12px;
          margin-bottom: 12px;
        }
        .info-card {
          background: white;
          border: 1px solid #e2e8f0;
          border-radius: 8px;
          padding: 12px;
        }
        
        .info-card h3 {
          font-family: 'Moul', serif;
          font-size: 12px;
          color: #1e40af;
          margin: 0 0 10px;
          padding-bottom: 6px;
          border-bottom: 1px solid #e2e8f0;
        }
        
        /* ✅ Info Row - នៅជាប់គ្នា */
        .info-row-2col {
          display: grid;
          grid-template-columns: auto 1fr;
          gap: 4px 12px;
          padding: 5px 0;
          border-bottom: 1px solid #f8fafc;
          font-size: 10px;
          font-family: 'Siemreap', sans-serif;
          align-items: center;
        }
        .info-row-2col:last-child { border-bottom: none; }
        .info-row-2col .info-label {
          color: #64748b;
          font-weight: 500;
          white-space: nowrap;
        }
        .info-row-2col .info-value {
          color: #1e293b;
          font-weight: 600;
          text-align: left;
        }
        .info-row-2col .info-value.money { color: #16a34a; font-size: 12px; }
        
        /* ✅ Info Row with 2 items (label-value pair) */
        .info-pair {
          display: flex;
          justify-content: flex-start;
          gap: 8px;
          padding: 5px 0;
          border-bottom: 1px solid #f8fafc;
          font-size: 10px;
          font-family: 'Siemreap', sans-serif;
        }
        .info-pair:last-child { border-bottom: none; }
        .info-pair .info-label {
          color: #64748b;
          font-weight: 500;
          min-width: 85px;
        }
        .info-pair .info-value {
          color: #1e293b;
          font-weight: 600;
          flex: 1;
          text-align: left;
        }
        
        /* ✅ List Items */
        .list-item {
          padding: 5px 0;
          border-bottom: 1px solid #f8fafc;
        }
        .list-item:last-child { border-bottom: none; }
        .list-item-title {
          font-size: 10px;
          font-weight: 600;
          color: #1e293b;
        }
        .list-item-sub {
          font-size: 9px;
          color: #64748b;
          margin-top: 2px;
        }
        .empty-text {
          font-size: 10px;
          color: #cbd5e1;
          text-align: center;
          padding: 8px 0;
        }
        
        /* ✅ Skills */
        .skill-chip {
          display: inline-block;
          padding: 3px 8px;
          background: #eff6ff;
          color: #1e40af;
          border-radius: 4px;
          font-size: 10px;
          font-weight: 500;
          margin: 2px;
        }
        
        /* ✅ Full Width Card */
        .full-card {
          background: white;
          border: 1px solid #e2e8f0;
          border-radius: 8px;
          padding: 12px;
          margin-bottom: 12px;
        }
        .full-card h3 {
          font-family: 'Moul', serif;
          font-size: 12px;
          color: #1e40af;
          margin: 0 0 10px;
          padding-bottom: 6px;
          border-bottom: 1px solid #e2e8f0;
        }
        .list-grid {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 6px 15px;
        }
        
        /* ✅ Footer */
        .footer {
          margin-top: 20px;
          display: flex;
          justify-content: space-around;
          font-family: 'Siemreap', sans-serif;
          font-size: 11px;
        }
        .signature-box {
          text-align: center;
          width: 180px;
        }
        .signature-line {
          border-top: 1px solid #333;
          margin-top: 50px;
          padding-top: 5px;
        }
        
        .footer-note {
          text-align: center;
          margin-top: 20px;
          font-family: 'Siemreap', sans-serif;
          font-size: 9px;
          color: #94a3b8;
        }
        
        .no-print {
          text-align: center; margin-top: 25px;
          padding-top: 15px; border-top: 1px dashed #cbd5e1;
        }
        .btn-print {
          padding: 12px 30px; font-size: 14px; cursor: pointer;
          background: #1e40af; color: white; border: none;
          border-radius: 8px; font-family: 'Siemreap', sans-serif;
          margin: 0 5px;
        }
        .btn-close {
          padding: 12px 30px; font-size: 14px; cursor: pointer;
          background: #64748b; color: white; border: none;
          border-radius: 8px; font-family: 'Siemreap', sans-serif;
          margin: 0 5px;
        }
                /* ✅ លាក់ប៊ូតុងនៅពេល Print */
        @media print { 
          .no-print { display: none !important; } 
          body { padding: 0; } 
        }
      </style>
    </head>
    <body>
      <div class="header">
        <div class="header-left">
          <div class="logo-box">
            ${DB.settings.companyLogo ? `<img src="${DB.settings.companyLogo}">` : ''}
          </div>
          <div class="company-info">
            <div class="company-name-kh">ក្រុមហ៊ុន សុកន ត្រេនស្ព័ត ឯ.ក</div>
            <div class="company-name-en">SOKAN TRANSPORT PTE., LTD.</div>
          </div>
        </div>
        <div class="header-right">
          <div>ព្រះរាជាណាចក្រកម្ពុជា</div>
          <div>ជាតិ សាសនា ព្រះមហាក្សត្រ</div>
        </div>
      </div>
      
      <div class="title">ប្រវត្តិរូបបុគ្គលិក</div>
      <div class="subtitle">Employee Profile</div>
      
      <!-- ✅ Profile Header -->
      <div class="profile-header">
        <div class="profile-photo">
          ${e.photo 
            ? `<img src="${e.photo}">` 
            : `<div class="avatar-placeholder">${(e.full_name || 'E').charAt(0)}</div>`}
        </div>
        <div class="profile-info">
          <div class="profile-name">${e.full_name || '-'}</div>
          <div class="profile-id">អត្តលេខ: ${e.employee_id || '-'}</div>
          <div class="profile-code">កូដ: ${e.code || '-'}</div>
          <div class="profile-badges">
            <span class="badge badge-green">${e.status || 'active'}</span>
            <span class="badge badge-blue">${getDeptName(e.department_id)}</span>
            <span class="badge badge-purple">${getPosName(e.position_id)}</span>
          </div>
        </div>
        <div class="profile-codes">
          <div class="qr-box">${qrSvg}</div>
          <div class="barcode-box">
            ${barcodeSvg}
            <div class="barcode-label">${barcodeData}</div>
          </div>
        </div>
      </div>
      
      <!-- ✅ Personal + Contact -->
      <div class="section-grid">
        <div class="info-card">
          <h3>👤 ព័ត៌មានផ្ទាល់ខ្លួន</h3>
          <div class="info-pair">
            <span class="info-label">ភេទ:</span>
            <span class="info-value">${e.gender === 'M' ? 'ប្រុស' : 'ស្រី'}</span>
          </div>
          <div class="info-pair">
            <span class="info-label">ថ្ងៃកំណើត:</span>
            <span class="info-value">${e.date_of_birth || '-'}</span>
          </div>
          <div class="info-pair">
            <span class="info-label">សញ្ជាតិ:</span>
            <span class="info-value">${e.nationality || 'Khmer'}</span>
          </div>
          <div class="info-pair">
            <span class="info-label">គ្រួសារ:</span>
            <span class="info-value">${e.marital_status || 'single'}</span>
          </div>
          <div class="info-pair">
            <span class="info-label">អ.ប័ណ្ណ:</span>
            <span class="info-value">${e.national_id || '-'}</span>
          </div>
        </div>
        
        <div class="info-card">
          <h3>📞 ព័ត៌មានទំនាក់ទំនង</h3>
          <div class="info-pair">
            <span class="info-label">ទូរស័ព្ទ:</span>
            <span class="info-value">${e.phone || '-'}</span>
          </div>
          <div class="info-pair">
            <span class="info-label">អ៊ីមែល:</span>
            <span class="info-value">${e.email || '-'}</span>
          </div>
          <div class="mb-4 col-span-1 md:col-span-2">
  <label class="block text-xs font-semibold text-slate-700 mb-2">អាសយដ្ឋាន (ជ្រើសរើសទីតាំង)</label>
  
  <div class="grid grid-cols-2 md:grid-cols-4 gap-3 mb-3">
    <!-- ខេត្ត -->
    <div>
      <label class="block text-[11px] text-slate-500 mb-1">ខេត្ត/ក្រុង *</label>
      <select id="addrProvince" class="input" onchange="updateDistricts()" required>
        <option value="">-- ជ្រើសរើសខេត្ត --</option>
      </select>
    </div>
    <!-- ស្រុក -->
    <div>
      <label class="block text-[11px] text-slate-500 mb-1">ស្រុក/ខណ្ឌ *</label>
      <select id="addrDistrict" class="input" onchange="updateCommunes()" required disabled>
        <option value="">-- ជ្រើសរើសស្រុក --</option>
      </select>
    </div>
    <!-- ឃុំ -->
    <div>
      <label class="block text-[11px] text-slate-500 mb-1">ឃុំ/សង្កាត់ *</label>
      <select id="addrCommune" class="input" onchange="updateVillages()" required disabled>
        <option value="">-- ជ្រើសរើសឃុំ --</option>
      </select>
    </div>
    <!-- ភូមិ -->
    <div>
      <label class="block text-[11px] text-slate-500 mb-1">ភូមិ *</label>
      <select id="addrVillage" class="input" required disabled>
        <option value="">-- ជ្រើសរើសភូមិ --</option>
      </select>
    </div>
  </div>

  <div class="mb-3">
    <label class="block text-[11px] text-slate-500 mb-1">ផ្លូវ ឬផ្ទះលេខ (បើមាន)</label>
    <input id="addrStreet" type="text" class="input" placeholder="ឧទាហរណ៍៖ ផ្លូវលេខ 271, ផ្ទះលេខ 12A" oninput="updateFullAddress()">
  </div>

  <div>
    <label class="block text-[11px] text-slate-500 mb-1">អាសយដ្ឋានពេញលេញ</label>
    <textarea id="empAddress" class="input bg-slate-50 text-slate-700" rows="2" readonly placeholder="អាសយដ្ឋាននឹងបង្ហាញនៅទីនេះ..."></textarea>
  </div>
</div>
          <div class="info-pair">
            <span class="info-label">ទំនាក់ទំនង:</span>
            <span class="info-value">${e.emergency_name || '-'} (${e.emergency_phone || '-'})</span>
          </div>
        </div>
      </div>
      
      <!-- ✅ Employment + Salary -->
      <div class="section-grid">
        <div class="info-card">
          <h3>💼 ព័ត៌មានការងារ</h3>
          <div class="info-pair">
            <span class="info-label">ផ្នែក:</span>
            <span class="info-value">${getDeptName(e.department_id)}</span>
          </div>
          <div class="info-pair">
            <span class="info-label">មុខតំណែង:</span>
            <span class="info-value">${getPosName(e.position_id)}</span>
          </div>
          <div class="info-pair">
            <span class="info-label">កម្រិត:</span>
            <span class="info-value">${getGradeName(e.grade_id)}</span>
          </div>
          <div class="info-pair">
            <span class="info-label">ថ្ងៃចូល:</span>
            <span class="info-value">${e.hire_date || '-'}</span>
          </div>
          <div class="info-pair">
            <span class="info-label">រយៈពេលធ្វើការ:</span>
            <span class="info-value">${calculateYearsOfService(e.hire_date)}</span>
          </div>
          <div class="info-pair">
            <span class="info-label">ប្រភេទផ្លូវ:</span>
            <span class="info-value">${e.route_type === 'long' ? 'ផ្លូវវែង' : e.route_type === 'short' ? 'ផ្លូវខ្លី' : '-'}</span>
          </div>
          <div class="info-pair">
            <span class="info-label">ប្រភេទឡាន:</span>
            <span class="info-value">${e.truck_type === '6_wheels' ? 'កង់ ៦' : e.truck_type === '10_wheels' ? 'កង់ ១០' : e.truck_type === 'container' ? 'កុងតឺន័រ' : e.truck_type === 'other' ? 'ផ្សេងៗ' : '-'}</span>
          </div>
        </div>
        
        <div class="info-card">
          <h3>💰 ប្រាក់ខែ & ធានារ៉ាប់រង</h3>
          <div class="info-pair">
            <span class="info-label">ប្រាក់ខែគោល:</span>
            <span class="info-value money">$${parseFloat(e.base_salary || 0).toFixed(2)}</span>
          </div>
          <div class="info-pair">
            <span class="info-label">រូបិយប័ណ្ណ:</span>
            <span class="info-value">${e.salary_currency || 'USD'}</span>
          </div>
          <div class="info-pair">
            <span class="info-label">ធានារ៉ាប់រង:</span>
            <span class="info-value">${(e.insurances || []).length} ក្រុមហ៊ុន</span>
          </div>
        </div>
      </div>
      
      <!-- ✅ Education + Skills -->
      <div class="section-grid">
        <div class="info-card">
          <h3>🎓 ការសិក្សា</h3>
          ${educationRows}
        </div>
        
        <div class="info-card">
          <h3>🎯 ជំនាញ</h3>
          <div>${skillsList}</div>
        </div>
      </div>
      
      <!-- ✅ Employment History -->
      <div class="full-card">
        <h3>📜 ប្រវត្តិការងារ</h3>
        <div class="list-grid">${historyRows}</div>
      </div>
      
            <!-- ✅ Documents -->
      <div class="full-card">
        <h3>📎 ឯកសារភ្ជាប់ (${(e.documents || []).length})</h3>
        <div class="list-grid">
          ${(e.documents || []).length > 0 
            ? (e.documents || []).map(d => `
                <div class="list-item">
                  <div class="list-item-title">${d.isPDF ? '📕' : d.isImage ? '🖼️' : '📄'} ${escapeHtml(d.name)}</div>
                  <div class="list-item-sub">${d.size || ''} · ${d.category || 'other'}</div>
                </div>
              `).join('')
            : '<div class="empty-text">មិនមានឯកសារ</div>'
          }
        </div>
      </div>
      
      <!-- ✅ Insurance -->
      <div class="full-card">
        <h3>🛡️ ធានារ៉ាប់រង</h3>
        <div class="list-grid">${insuranceRows}</div>
      </div>
      
      <!-- ✅ Signatures -->
      <div class="footer">
        <div class="signature-box">
          <div>ហត្ថលេខាបុគ្គលិក</div>
          <div class="signature-line"></div>
        </div>
        <div class="signature-box">
          <div>ហត្ថលេខានាយក</div>
          <div class="signature-line"></div>
        </div>
      </div>
      
      <div class="footer-note">
        បង្កើតនៅ ថ្ងៃទី ${new Date().getDate()} ខែ ${new Date().getMonth()+1} ឆ្នាំ ${new Date().getFullYear()}
      </div>
      
      <div class="no-print">
        <button onclick="window.print()" class="btn-print">🖨️ បោះពុម្ព / Save as PDF</button>
        <button onclick="window.close()" class="btn-close">✖️ បិទ</button>
      </div>
    </body>
    </html>
  `;
  
  printWindow.document.write(html);
  printWindow.document.close();
  toast('🖨️ ចុច Print ដើម្បី Save as PDF');
}

// =====================================================
// ✅ GENERATE QR CODE (SVG - មិនត្រូវការ API)
// =====================================================
function generateQRCodeSVG(data, size) {
  // បង្កើត Matrix សាមញ្ញ (Algorithm មូលដ្ឋាន)
  const matrix = generateQRMatrix(data);
  const moduleSize = size / matrix.length;
  
  let svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" width="${size}" height="${size}">`;
  svg += `<rect width="${size}" height="${size}" fill="white"/>`;
  
  matrix.forEach((row, y) => {
    row.forEach((cell, x) => {
      if (cell) {
        svg += `<rect x="${x * moduleSize}" y="${y * moduleSize}" width="${moduleSize}" height="${moduleSize}" fill="black"/>`;
      }
    });
  });
  
  svg += '</svg>';
  return svg;
}

function generateQRMatrix(data) {
  // ✅ QR Code សាមញ្ញ (Mock - បង្ហាញ Pattern ដូច QR)
  const size = 25;
  const matrix = Array(size).fill(null).map(() => Array(size).fill(false));
  
  // ✅ Hash Data ទៅ Pattern
  let hash = 0;
  for (let i = 0; i < data.length; i++) {
    hash = ((hash << 5) - hash) + data.charCodeAt(i);
    hash = hash & hash;
  }
  
  // ✅ Finders (3 corners)
  const finderPatterns = [[0, 0], [0, size - 7], [size - 7, 0]];
  finderPatterns.forEach(([fy, fx]) => {
    for (let y = 0; y < 7; y++) {
      for (let x = 0; x < 7; x++) {
        if (y === 0 || y === 6 || x === 0 || x === 6 || (y >= 2 && y <= 4 && x >= 2 && x <= 4)) {
          matrix[fy + y][fx + x] = true;
        }
      }
    }
  });
  
  // ✅ Random pattern ផ្សេងទៀត
  let seed = Math.abs(hash);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      // រំលង Finders
      if ((y < 8 && x < 8) || (y < 8 && x >= size - 8) || (y >= size - 8 && x < 8)) continue;
      
      seed = (seed * 1103515245 + 12345) & 0x7fffffff;
      matrix[y][x] = (seed % 100) < 45;
    }
  }
  
  return matrix;
}

// =====================================================
// ✅ GENERATE BARCODE (SVG - Code 128 Style)
// =====================================================
function generateBarcodeSVG(data, width, height) {
  // ✅ Code 128 Style Pattern
  const patterns = {
    '0': '11011001100', '1': '11001101100', '2': '11001100110',
    '3': '10010011000', '4': '10010001100', '5': '10001001100',
    '6': '10011001000', '7': '10011000100', '8': '10001100100',
    '9': '11001001000', 'A': '11001000100', 'B': '11000100100',
    'C': '10110011100', 'D': '10011011100', 'E': '10011001110',
    'F': '10111001100', 'G': '10011101100', 'H': '10011100110',
    'I': '11001110010', 'J': '11001011100', 'K': '11001001110',
    'L': '11011100100', 'M': '11001110100', 'N': '11101101110',
    'O': '11101001100', 'P': '11100101100', 'Q': '11100100110',
    'R': '11101100100', 'S': '11100110100', 'T': '11100110010',
    'U': '11011011000', 'V': '11011000110', 'W': '11000110110',
    'X': '10100011000', 'Y': '10001011000', 'Z': '10001000110'
  };
  
  // ✅ Start + Data + Stop
  let bits = '11010010000'; // Start Code B
  for (let i = 0; i < data.length; i++) {
    const c = data[i].toUpperCase();
    bits += patterns[c] || patterns['0'];
  }
  bits += '1100011101011'; // Stop
  
  // ✅ Build SVG
  const barWidth = width / bits.length;
  let svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}">`;
  svg += `<rect width="${width}" height="${height}" fill="white"/>`;
  
  bits.split('').forEach((bit, i) => {
    if (bit === '1') {
      svg += `<rect x="${i * barWidth}" y="0" width="${barWidth}" height="${height - 8}" fill="black"/>`;
    }
  });
  
  svg += '</svg>';
  return svg;
}

// =====================================================
// ✅ EMPLOYEE MASTER REPORT - PDF (HTML Print)
// =====================================================
function exportEmployeesReportPDF2() {
  const _hasNssf = e => Boolean(
    e.has_nssf || (e.nssf_no && String(e.nssf_no).trim()) ||
    (e.insurances || []).some(i => String(i.type || '').toUpperCase().includes('NSSF') || String(i.type || '').includes('ប.ស.ស'))
  );
  const _getNssfNo = e => {
    if (e.nssf_no && String(e.nssf_no).trim()) return String(e.nssf_no).trim();
    const ins = (e.insurances || []).find(i => String(i.type || '').toUpperCase().includes('NSSF') || String(i.type || '').includes('ប.ស.ស'));
    return ins?.card_no || '';
  };
  const _hasTax = e => Boolean(e.tax_declared || (e.tax_name && String(e.tax_name).trim()) || (e.tax_tin && String(e.tax_tin).trim()));

  const q = (document.getElementById('empSearch')?.value || '').toLowerCase();
  const st = document.getElementById('empStatusF')?.value || '';
  const deptId = +document.getElementById('empDeptF')?.value || null;
  const branchId = +document.getElementById('empBranchF')?.value || null;
  const nssfF = document.getElementById('empNssfF')?.value || '';
  const taxF = document.getElementById('empTaxF')?.value || '';
  const routeF = document.getElementById('empRouteF')?.value || '';
  const truckF = document.getElementById('empTruckF')?.value || '';
  const yearF = document.getElementById('empYearF')?.value || '';

  const list = DB.employees.filter(e => {
    const yearsOfService = calculateYearsOfService(e.hire_date);
    const routeText = e.route_type === 'long' ? 'ផ្លូវវែង' : e.route_type === 'short' ? 'ផ្លូវខ្លី' : '';
    const truckText = e.truck_type === '6_wheels' ? 'កង់ ៦' : e.truck_type === '10_wheels' ? 'កង់ ១០' : e.truck_type === 'container' ? 'កុងតឺន័រ' : '';
    const nssfNo = _getNssfNo(e);
    const searchString = `${e.full_name} ${e.employee_id} ${e.code} ${nssfNo} ${e.tax_name || ''} ${e.tax_tin || ''} ${routeText} ${truckText} ${yearsOfService}`.toLowerCase();

    const m = !q || searchString.includes(q);
    const matchStatus = !st || e.status === st;
    const matchDept = !deptId || e.department_id === deptId;
    const matchBranch = !branchId || e.branch_id === branchId;
    const matchRoute = !routeF || e.route_type === routeF;
    const matchTruck = !truckF || e.truck_type === truckF;
    const matchNssf = !nssfF || (nssfF === 'has' ? _hasNssf(e) : !_hasNssf(e));
    const matchTax = !taxF || (taxF === 'has' ? _hasTax(e) : !_hasTax(e));

    let matchYear = true;
    if (yearF && e.hire_date) {
      const years = getServiceDuration(e.hire_date).years;
      if (yearF === 'less_1') matchYear = years < 1;
      else if (yearF === '1_3') matchYear = years >= 1 && years <= 3;
      else if (yearF === '3_6') matchYear = years > 3 && years <= 6;
      else if (yearF === '6_10') matchYear = years > 6 && years <= 10;
      else if (yearF === '10_15') matchYear = years > 10 && years <= 15;
      else if (yearF === 'over_15') matchYear = years > 15;
    }

    const isResignedOrTerminated = e.status === 'resigned' || e.status === 'terminated';
    const showResigned = q.includes('resigned') || q.includes('terminated') || st === 'resigned' || st === 'terminated';
    if (isResignedOrTerminated && !showResigned) return false;

    return m && matchStatus && matchDept && matchBranch && matchNssf && matchTax && matchRoute && matchTruck && matchYear;
  });

  if (!list.length) {
    toast('❌ គ្មានទិន្នន័យ', 'error');
    return;
  }

  const getDeptPriority = (deptName) => {
    const d = String(deptName || '').toLowerCase();
    if (d.includes('រដ្ឋបាល') || d.includes('admin')) return 0;
    return 1;
  };
  const getGradeRank = (emp) => {
    const posObj = (DB.positions || []).find(p => p.id === emp.position_id);
    const g = String(emp.job_grade || emp.grade || posObj?.grade || '').toUpperCase();
    const m = g.match(/G(\d+)/);
    if (m) return Number(m[1]) * 10;
    if (g.includes('DIRECTOR') || g.includes('នាយក')) return 60;
    if (g.includes('MANAGER') || g.includes('ប្រធានផ្នែក')) return 50;
    if (g.includes('LEAD') || g.includes('SUPERVISOR')) return 40;
    if (g.includes('SENIOR') || g.includes('ជាន់ខ្ពស់')) return 30;
    if (g.includes('OFFICER') || g.includes('STAFF')) return 20;
    if (g.includes('JUNIOR')) return 10;
    return 0;
  };
  const getPosRank = (posName) => {
    const p = String(posName || '').toLowerCase();
    if (p.includes('director') || p.includes('ceo') || p.includes('នាយក')) return 100;
    if (p.includes('manager') || p.includes('ប្រធានផ្នែក') || p.includes('ប្រធាននាយកដ្ឋាន')) return 85;
    if (p.includes('chief') || p.includes('head')) return 75;
    if (p.includes('supervisor') || p.includes('lead') || p.includes('ប្រធានក្រុម')) return 65;
    if (p.includes('senior') || p.includes('ជាន់ខ្ពស់')) return 55;
    if (p.includes('accountant') || p.includes('engineer') || p.includes('officer') || p.includes('executive') || p.includes('មន្ត្រី')) return 45;
    if (p.includes('staff') || p.includes('assistant') || p.includes('ជំនួយការ')) return 35;
    if (p.includes('driver') || p.includes('បើកបរ')) return 25;
    if (p.includes('សំបកទូ') || p.includes('guard') || p.includes('security') || p.includes('សន្តិសុខ')) return 15;
    return 10;
  };
  const isDriverDept = (emp) => {
    const dept = String(getDeptName(emp.department_id) || '').toLowerCase();
    return dept.includes('driver') || dept.includes('បើកបរ');
  };
  const isDriverEmp = (emp) => {
    const pos = String(getPosName(emp.position_id) || '').toLowerCase();
    return isDriverDept(emp) || pos.includes('driver') || pos.includes('បើកបរ');
  };
  const compareCode = (a, b) => String(a.code || a.employee_id || '').trim().localeCompare(String(b.code || b.employee_id || '').trim(), undefined, { numeric: true, sensitivity: 'base' });
  const originalIndexMap = new Map(list.map((emp, idx) => [emp, idx]));

  list.sort((a, b) => {
    const deptA = String(getDeptName(a.department_id) || '');
    const deptB = String(getDeptName(b.department_id) || '');
    const deptPriorityDiff = getDeptPriority(deptA) - getDeptPriority(deptB);
    if (deptPriorityDiff !== 0) return deptPriorityDiff;
    const deptCmp = deptA.localeCompare(deptB, 'km');
    if (deptCmp !== 0) return deptCmp;
    if (isDriverDept(a) && isDriverDept(b)) {
      const codeCmp = compareCode(a, b);
      if (codeCmp !== 0) return codeCmp;
    }
    const gradeDiff = getGradeRank(b) - getGradeRank(a);
    if (gradeDiff !== 0) return gradeDiff;
    const posA = String(getPosName(a.position_id) || '');
    const posB = String(getPosName(b.position_id) || '');
    const posRankDiff = getPosRank(posB) - getPosRank(posA);
    if (posRankDiff !== 0) return posRankDiff;
    const posNameCmp = posA.localeCompare(posB, 'km');
    if (posNameCmp !== 0) return posNameCmp;
    if (isDriverEmp(a) && isDriverEmp(b)) {
      const codeCmp = compareCode(a, b);
      if (codeCmp !== 0) return codeCmp;
    }
    const dateA = a.hire_date ? new Date(a.hire_date).getTime() : Number.MAX_SAFE_INTEGER;
    const dateB = b.hire_date ? new Date(b.hire_date).getTime() : Number.MAX_SAFE_INTEGER;
    if (dateA !== dateB) return dateA - dateB;
    return (originalIndexMap.get(a) ?? 0) - (originalIndexMap.get(b) ?? 0);
  });

  const printWindow = window.open('', '_blank');
  if (!printWindow) {
    toast('❌ Browser បិទ Popup', 'error');
    return;
  }

  const html = `
    <!DOCTYPE html>
    <html lang="km">
    <head>
      <meta charset="UTF-8">
      <title>Employee Master Report</title>
      <link href="https://fonts.googleapis.com/css2?family=Moul&family=Siemreap&display=swap" rel="stylesheet">
      <style>
        @page { size: A4 landscape; margin: 8mm; }
        * { box-sizing: border-box; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
        html, body { width: 100%; font-family: 'Siemreap', sans-serif; margin: 0; padding: 12px; color: #1e293b; font-size: 11px; background: #ffffff; }
        .header { display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 12px; padding-bottom: 10px; border-bottom: 2px solid #1e40af; min-height: 95px; }
        .header-left { display: flex; flex-direction: column; align-items: center; text-align: center; width: 250px; }
        .logo-box { width: 70px; height: 70px; display: flex; align-items: center; justify-content: center; margin-bottom: 6px; }
        .logo-box img { width: 100%; height: 100%; object-fit: contain; }
        .company-info { text-align: center; width: 100%; }
        .company-name-kh { font-family: 'Moul', serif; font-size: 12px; color: #1e40af; margin: 0; line-height: 1.5; white-space: nowrap; }
        .company-name-en { font-family: 'Moul', serif; font-size: 10px; color: #1e40af; margin: 3px 0 0; white-space: nowrap; }
        .header-right { text-align: center; font-family: 'Moul', serif; font-size: 13px; line-height: 1.8; color: #1e40af; padding-top: 8px; }
        .title { font-family: 'Moul', serif; font-size: 16px; margin: 12px 0 5px; text-align: center; color: #1e40af; }
        .subtitle { font-family: 'Moul', serif; font-size: 12px; margin: 0 0 10px; text-align: center; color: #1e40af; }
        table { width: 100%; border-collapse: collapse; font-family: 'Siemreap', sans-serif; font-size: 8px; table-layout: fixed; }
        thead { display: table-header-group; }
        tbody tr { break-inside: avoid; page-break-inside: avoid; }
        th, td { border: 1px solid #333; padding: 4px 2.5px; text-align: center; vertical-align: middle; overflow-wrap: break-word; word-wrap: break-word; white-space: normal; }
        th { background: #1e40af; color: white; font-family: 'Moul', serif; font-size: 7.5px; line-height: 1.3; font-weight: 400; }
        td.name { text-align: left; padding-left: 5px; }
        td.money { text-align: right; padding-right: 5px; white-space: nowrap; }
        th:nth-child(1), td:nth-child(1) { width: 3%; }
        th:nth-child(2), td:nth-child(2) { width: 6%; }
        th:nth-child(3), td:nth-child(3) { width: 10%; }
        th:nth-child(4), td:nth-child(4) { width: 3%; }
        th:nth-child(5), td:nth-child(5) { width: 6%; }
        th:nth-child(6), td:nth-child(6) { width: 7%; }
        th:nth-child(7), td:nth-child(7) { width: 6.5%; }
        th:nth-child(8), td:nth-child(8) { width: 6%; }
        th:nth-child(9), td:nth-child(9) { width: 4%; }
        th:nth-child(10), td:nth-child(10) { width: 4%; }
        th:nth-child(11), td:nth-child(11) { width: 8.5%; }
        th:nth-child(12), td:nth-child(12) { width: 6%; }
        th:nth-child(13), td:nth-child(13) { width: 6%; }
        th:nth-child(14), td:nth-child(14) { width: 6.5%; }
        th:nth-child(15), td:nth-child(15) { width: 5%; }
        th:nth-child(16), td:nth-child(16) { width: 5%; }
        th:nth-child(17), td:nth-child(17) { width: 4.5%; }
        th:nth-child(18), td:nth-child(18) { width: 3%; }
        .footer { margin-top: 15px; text-align: right; font-family: 'Siemreap', sans-serif; font-size: 11px; }
        .no-print { text-align: center; margin-top: 25px; padding-top: 15px; border-top: 1px dashed #cbd5e1; }
        .btn-print { padding: 12px 30px; font-size: 14px; cursor: pointer; background: #1e40af; color: white; border: none; border-radius: 8px; font-family: 'Siemreap', sans-serif; margin: 0 5px; }
        .btn-close { padding: 12px 30px; font-size: 14px; cursor: pointer; background: #64748b; color: white; border: none; border-radius: 8px; font-family: 'Siemreap', sans-serif; margin: 0 5px; }
        @media print {
          .no-print { display: none !important; }
          html, body { width: 100% !important; margin: 0 !important; padding: 0 !important; background: #ffffff !important; }
        }
      </style>
    </head>
    <body>
      <div class="header">
        <div class="header-left">
          <div class="logo-box">${DB.settings.companyLogo ? `<img src="${DB.settings.companyLogo}">` : ''}</div>
          <div class="company-info">
            <div class="company-name-kh">ក្រុមហ៊ុន សុកន ត្រេនស្ព័ត ឯ.ក</div>
            <div class="company-name-en">SOKAN TRANSPORT PTE., LTD.</div>
          </div>
        </div>
        <div class="header-right">
          <div>ព្រះរាជាណាចក្រកម្ពុជា</div>
          <div>ជាតិ សាសនា ព្រះមហាក្សត្រ</div>
        </div>
      </div>
      <div class="title">បញ្ជីឈ្មោះបុគ្គលិក</div>
      <div class="subtitle">គិតត្រឹមថ្ងៃទី ${new Date().getDate()} ខែ ${new Date().getMonth()+1} ឆ្នាំ ${new Date().getFullYear()}</div>
      <div style="text-align: center; font-size: 10px; margin-bottom: 10px; font-family: 'Siemreap', sans-serif; color: #475569;">
        ${q ? `<span style="margin: 0 5px;">🔍 ស្វែងរក: <b>${escapeHtml(q)}</b></span>` : ''}
        ${st ? `<span style="margin: 0 5px;">📌 ស្ថានភាព: <b>${escapeHtml(st)}</b></span>` : ''}
        ${deptId ? `<span style="margin: 0 5px;">🏢 ផ្នែក: <b>${escapeHtml(getDeptName(deptId))}</b></span>` : ''}
        ${branchId ? `<span style="margin: 0 5px;">🏬 សាខា: <b>${escapeHtml(DB.branches.find(b => b.id === branchId)?.name || '')}</b></span>` : ''}
        ${nssfF ? `<span style="margin: 0 5px;">🛡️ ប.ស.ស: <b>${nssfF === 'has' ? 'មាន ប.ស.ស' : 'គ្មាន ប.ស.ស'}</b></span>` : ''}
        ${taxF ? `<span style="margin: 0 5px;">🧾 ប្រកាសពន្ធ: <b>${taxF === 'has' ? 'មានឈ្មោះប្រកាសពន្ធ' : 'មិនទាន់ប្រកាសពន្ធ'}</b></span>` : ''}
        ${routeF ? `<span style="margin: 0 5px;">🛣️ ផ្លូវ: <b>${routeF === 'long' ? 'ផ្លូវវែង' : 'ផ្លូវខ្លី'}</b></span>` : ''}
        ${truckF ? `<span style="margin: 0 5px;">🚚 ឡាន: <b>${truckF === '6_wheels' ? 'កង់ ៦' : truckF === '10_wheels' ? 'កង់ ១០' : 'ផ្សេងៗ'}</b></span>` : ''}
        ${yearF ? `<span style="margin: 0 5px;">⏳ រយៈពេល: <b>${yearF === 'less_1' ? 'ក្រោម ១ ឆ្នាំ' : yearF === '1_3' ? '១-៣ ឆ្នាំ' : yearF === '3_6' ? '៣-៦ ឆ្នាំ' : yearF === '6_10' ? '៦-១០ ឆ្នាំ' : yearF === '10_15' ? '១០-១៥ ឆ្នាំ' : 'លើស ១៥ ឆ្នាំ'}</b></span>` : ''}
      </div>
      <table>
        <thead>
          <tr>
            <th>ល.រ</th>
            <th>អត្តលេខ</th>
            <th>ឈ្មោះបុគ្គលិក</th>
            <th>ភេទ</th>
            <th>ថ្ងៃខែឆ្នាំកំណើត</th>
            <th>លេខទូរស័ព្ទ</th>
            <th>អត្តសញ្ញាណប័ណ្ណ</th>
            <th>ប័ណ្ណបើកបរ</th>
            <th>ប្រភេទផ្លូវ</th>
            <th>ប្រភេទឡាន</th>
            <th>មុខតំណែង</th>
            <th>សាខា</th>
            <th>ថ្ងៃចូលបម្រើការងារ</th>
            <th>អាយុកាលការងារ</th>
            <th>ប.ស.ស</th>
            <th>ប្រកាសពន្ធ</th>
            <th>ប្រាក់ខែគោល</th>
            <th>ស្ថានភាព</th>
          </tr>
        </thead>
        <tbody>
          ${list.map((e, idx) => `
            <tr>
              <td>${String(idx + 1).padStart(2, '0')}</td>
              <td>${escapeHtml(e.employee_id || e.code || '')}</td>
              <td class="name">${escapeHtml(e.full_name || '')}</td>
              <td>${e.gender === 'M' ? 'ប្រុស' : 'ស្រី'}</td>
              <td>${escapeHtml(e.date_of_birth || '-')}</td>
              <td>${escapeHtml(e.phone || '')}</td>
              <td>${escapeHtml(e.national_id || '-')}</td>
              <td>${escapeHtml(e.driving_license_no || '-')}</td>
              <td>${e.route_type === 'long' ? 'ផ្លូវវែង' : e.route_type === 'short' ? 'ផ្លូវខ្លី' : '-'}</td>
              <td>${e.truck_type === '6_wheels' ? 'កង់ ៦' : e.truck_type === '10_wheels' ? 'កង់ ១០' : e.truck_type === 'container' ? 'កុងតឺន័រ' : e.truck_type === 'other' ? 'ផ្សេងៗ' : '-'}</td>
              <td class="name">${escapeHtml(getPosName(e.position_id))}</td>
              <td>${escapeHtml(DB.branches.find(b => b.id === e.branch_id)?.name || '-')}</td>
              <td>${escapeHtml(e.hire_date || '')}</td>
              <td>${escapeHtml(calculateYearsOfService(e.hire_date))}</td>
              <td>${_hasNssf(e) ? escapeHtml(_getNssfNo(e) || 'មាន') : 'គ្មាន'}</td>
              <td>${_hasTax(e) ? escapeHtml(e.tax_name || e.tax_tin || 'ប្រកាសពន្ធ') : 'មិនទាន់'}</td>
              <td class="money">$${parseFloat(e.base_salary || 0).toFixed(2)}</td>
              <td>${escapeHtml(e.status || '')}</td>
            </tr>
          `).join('')}
        </tbody>
      </table>
      <div class="footer">បានធ្វើនៅ ថ្ងៃទី ${new Date().getDate()} ខែ ${new Date().getMonth()+1} ឆ្នាំ ${new Date().getFullYear()}</div>
      <div class="no-print">
        <button onclick="window.print()" class="btn-print">🖨️ បោះពុម្ព / Save as PDF</button>
        <button onclick="window.close()" class="btn-close">✖️ បិទ</button>
      </div>
    </body>
    </html>
  `;

  printWindow.document.write(html);
  printWindow.document.close();
  toast('🖨️ ចុច Print ដើម្បី Save as PDF');
}
// =====================================================
// ✅ ORGANIZATION CHART - ចាត់ថ្នាក់តាម Grade (ស្អាត)
// =====================================================
function renderOrgChart() {
  // ✅ ច្រោះយកតែបុគ្គលិកដែលនៅធ្វើការ (មិនបង្ហាញអ្នកលាឈប់ និងអ្នកបញ្ឈប់)
  const visibleEmployees = (DB.employees || []).filter(e => {
    const st = String(e.status || '').toLowerCase();
    return st !== 'resigned' && st !== 'terminated';
  });

  if (!visibleEmployees.length) {
    document.getElementById('pageContent').innerHTML = `
      <div class="card text-center py-12 text-slate-400">
        <div class="text-4xl mb-3">👥</div>
        <p>មិនមានបុគ្គលិក</p>
      </div>
    `;
    return;
  }

  // ✅ ចាត់ថ្នាក់បុគ្គលិកតាម Grade Level
  const employeesByGrade = {};
  visibleEmployees.forEach(e => {
    const grade = DB.jobGrades.find(g => g.id === e.grade_id);
    const level = grade?.level || 1;
    if (!employeesByGrade[level]) employeesByGrade[level] = [];
    employeesByGrade[level].push(e);
  });
  
  // ✅ តម្រៀប Level ពីខ្ពស់ទៅទាប
  const levels = Object.keys(employeesByGrade).map(Number).sort((a, b) => b - a);
  
  // ✅ Function បង្ហាញ Avatar
  function nodeAvatar(emp, size = 'w-14 h-14') {
    if (!emp) return `<div class="avatar-circle ${size} text-lg mx-auto">?</div>`;
    if (emp.photo) {
      return `<img src="${emp.photo}" class="${size} rounded-full object-cover mx-auto" loading="lazy">`;
    }
    return `<div class="avatar-circle ${size} text-lg mx-auto">${escapeHtml((emp.full_name || 'E').charAt(0))}</div>`;
  }
  
  // ✅ ពណ៌តាម Level
  const isKm = currentLang === 'km';
  const levelColors = {
    6: { bg: 'linear-gradient(135deg, #dc2626, #991b1b)', border: '#991b1b', label: isKm ? 'នាយក (Director)' : 'Director' },
    5: { bg: 'linear-gradient(135deg, #7c3aed, #5b21b6)', border: '#5b21b6', label: isKm ? 'ប្រធានផ្នែក (Manager)' : 'Manager' },
    4: { bg: 'linear-gradient(135deg, #2563eb, #1e40af)', border: '#1e40af', label: isKm ? 'ជំនាញជាន់ខ្ពស់ (Senior)' : 'Senior' },
    3: { bg: 'linear-gradient(135deg, #0891b2, #0e7490)', border: '#0e7490', label: isKm ? 'កម្រិតមធ្យម (Mid-Level)' : 'Mid-Level' },
    2: { bg: 'linear-gradient(135deg, #16a34a, #15803d)', border: '#15803d', label: isKm ? 'បុគ្គលិកថ្មី (Junior)' : 'Junior' },
    1: { bg: 'linear-gradient(135deg, #64748b, #475569)', border: '#475569', label: isKm ? 'កម្រិតដំបូង (Entry)' : 'Entry Level' }
  };

  const stats = {
    total: DB.employees.length,
    active: DB.employees.filter(e => e.status === 'active').length,
    levels: levels.length,
    departments: [...new Set(DB.employees.map(e => e.department_id))].length
  };

  document.getElementById('pageContent').innerHTML = `
    <div class="card">
      <h3 class="font-bold mb-2 text-center text-xl">${t('pageOrgchart')}</h3>
      <p class="text-center text-sm text-slate-500 mb-6">${isKm ? 'ចាត់ថ្នាក់តាមកម្រិតការងារ (ខ្ពស់ → ទាប)' : 'Hierarchy by Job Grade (Highest → Lowest)'}</p>

      <div class="flex flex-wrap justify-center gap-2 mb-6 pb-4 border-b">
        ${levels.map(level => {
          const grade = DB.jobGrades.find(g => g.level === level);
          const c = levelColors[level] || levelColors[1];
          return `
            <div class="flex items-center gap-2 px-3 py-1 rounded-full" style="background: #f1f5f9;">
              <div style="width:14px;height:14px;background:${c.bg};border-radius:4px;"></div>
              <span class="text-xs font-medium">${grade?.code || 'G' + level} - ${grade ? escapeHtml(locName(grade)) : c.label}</span>
            </div>
          `;
        }).join('')}
      </div>

      <div class="overflow-x-auto p-4">
        ${levels.map((level, idx) => {
          const grade = DB.jobGrades.find(g => g.level === level);
          const emps = employeesByGrade[level] || [];
          const c = levelColors[level] || levelColors[1];

          return `
            <div class="org-level-section">
              <div class="org-level-title" style="background: ${c.bg}; color: white;">
                <span>${grade?.code || 'G' + level}</span>
                <span>·</span>
                <span>${grade ? escapeHtml(locName(grade)) : c.label}</span>
                <span class="opacity-75">(${emps.length} ${isKm ? 'នាក់' : t('employees_plural')})</span>
              </div>

              <div class="org-nodes-row">
                ${emps.map(e => `
                  <div class="org-node" style="background: ${c.bg}; color: white; border-color: ${c.border}; padding: 14px 10px;">
                    ${nodeAvatar(e, 'w-14 h-14')}
                    <div class="font-bold text-xs mt-2">${escapeHtml(e.full_name || '-')}</div>
                    <div class="text-xs opacity-90 mt-1">${escapeHtml(getPosName(e.position_id))}</div>
                    <div class="text-xs opacity-75 mt-1">${escapeHtml(getDeptName(e.department_id))}</div>
                  </div>
                `).join('')}
              </div>

              ${idx < levels.length - 1 ? `
                <div class="org-connector-vertical" style="margin-top: 20px;"></div>
                <div class="org-connector-horizontal"></div>
              ` : ''}
            </div>
          `;
        }).join('')}
      </div>

      <div class="grid grid-cols-2 md:grid-cols-4 gap-3 mt-6 pt-6 border-t">
        <div class="text-center p-3 bg-blue-50 rounded-lg">
          <div class="text-2xl font-bold text-blue-600">${stats.total}</div>
          <div class="text-xs text-slate-500">${t('dashTotalEmp')}</div>
        </div>
        <div class="text-center p-3 bg-green-50 rounded-lg">
          <div class="text-2xl font-bold text-green-600">${stats.active}</div>
          <div class="text-xs text-slate-500">${t('stActive')}</div>
        </div>
        <div class="text-center p-3 bg-purple-50 rounded-lg">
          <div class="text-2xl font-bold text-purple-600">${stats.levels}</div>
          <div class="text-xs text-slate-500">${t('posLevel')}</div>
        </div>
        <div class="text-center p-3 bg-yellow-50 rounded-lg">
          <div class="text-2xl font-bold text-yellow-600">${stats.departments}</div>
          <div class="text-xs text-slate-500">${t('orgDepartments')}</div>
        </div>
      </div>
    </div>
  `;
}

// =====================================================
// ORGANIZATION
// =====================================================
function renderOrganization() {
  document.getElementById('pageContent').innerHTML = `
    <div class="grid grid-cols-1 lg:grid-cols-3 gap-4 mb-4">
      <button onclick="openOrgModal('company')" class="card card-click text-left"><div class="text-3xl mb-2">🏢</div><div class="font-bold">${t('orgCompanies')}</div><div class="text-xs text-slate-500">${DB.companies.length}</div></button>
      <button onclick="openOrgModal('branch')" class="card card-click text-left"><div class="text-3xl mb-2">🏬</div><div class="font-bold">${t('orgBranches')}</div><div class="text-xs text-slate-500">${DB.branches.length}</div></button>
      <button onclick="openOrgModal('department')" class="card card-click text-left"><div class="text-3xl mb-2">🏛️</div><div class="font-bold">${t('orgDepartments')}</div><div class="text-xs text-slate-500">${DB.departments.length}</div></button>
      <button onclick="openOrgModal('division')" class="card card-click text-left"><div class="text-3xl mb-2">📊</div><div class="font-bold">${t('orgDivisions')}</div><div class="text-xs text-slate-500">${DB.divisions.length}</div></button>
      <button onclick="openOrgModal('team')" class="card card-click text-left"><div class="text-3xl mb-2">👥</div><div class="font-bold">${t('orgTeams')}</div><div class="text-xs text-slate-500">${DB.teams.length}</div></button>
      <button onclick="openOrgModal('position')" class="card card-click text-left"><div class="text-3xl mb-2">💼</div><div class="font-bold">${t('orgPositions')}</div><div class="text-xs text-slate-500">${DB.positions.length}</div></button>
    </div>

    <div class="card mb-4">
      <div class="flex justify-between items-center mb-3">
        <h3 class="font-bold">🏛️ ${t('orgDepartments')}</h3>
        <button onclick="exportOrgPDF('department')" class="btn btn-secondary btn-sm">${t('pdfBtn')}</button>
      </div>
      <table class="w-full text-sm">
        <thead class="bg-slate-50"><tr>
          <th class="text-left p-3">${t('empCode')}</th>
          <th class="text-left p-3">${t('empName')}</th>
          <th class="text-right p-3">${t('employees_plural')}</th>
          <th class="text-right p-3">${t('actions')}</th>
        </tr></thead>
        <tbody>
          ${DB.departments.map(d => `
            <tr class="border-b table-row">
              <td class="p-3 font-mono text-xs text-blue-600">${escapeHtml(d.code)}</td>
              <td class="p-3 font-medium">${escapeHtml(locName(d))}</td>
              <td class="p-3 text-right font-bold">${DB.employees.filter(e => e.department_id === d.id).length}</td>
              <td class="p-3 text-right">
                <button onclick="editOrg('department', ${d.id})" class="text-amber-600 hover:bg-amber-50 px-2 py-1 rounded text-xs" title="${t('edit')}">✏️</button>
                <button onclick="deleteOrg('department', ${d.id})" class="text-red-600 hover:bg-red-50 px-2 py-1 rounded text-xs" title="${t('delete')}">🗑️</button>
              </td>
            </tr>
          `).join('')}
        </tbody>
      </table>
    </div>

    <div class="card">
      <h3 class="font-bold mb-3">🏬 ${t('orgBranches')}</h3>
      <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
        ${DB.branches.map(b => `
          <div class="p-4 border rounded-lg relative">
            <div class="absolute top-2 right-2 flex gap-1">
              <button onclick="editOrg('branch', ${b.id})" class="text-amber-600 hover:bg-amber-50 px-2 py-1 rounded text-xs" title="${t('edit')}">✏️</button>
              <button onclick="deleteOrg('branch', ${b.id})" class="text-red-600 hover:bg-red-50 px-2 py-1 rounded text-xs" title="${t('delete')}">🗑️</button>
            </div>
            <div class="w-12 h-12 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-lg flex items-center justify-center text-white text-xl">🏬</div>
            <div class="font-bold mt-2">${escapeHtml(locName(b))}</div>
            <div class="text-xs text-slate-500 font-mono">${escapeHtml(b.code)}</div>
          </div>
        `).join('')}
      </div>
    </div>
  `;
}

function getOrgTypeLabel(type) {
  const map = {
    company: t('orgCompanies'),
    branch: t('orgBranches'),
    department: t('orgDepartments'),
    division: t('orgDivisions'),
    team: t('orgTeams'),
    position: t('orgPositions')
  };
  return map[type] || type;
}

function editOrg(type, id) {
  const map = { company: DB.companies, branch: DB.branches, department: DB.departments, division: DB.divisions, team: DB.teams, position: DB.positions };
  const item = map[type]?.find(x => x.id === id);
  if (!item) return;
  const isKm = currentLang === 'km';
  const valKm = type === 'position' ? (item.title_km || item.title || '') : (item.name_km || item.name || '');
  const valEn = type === 'position' ? (item.title_en || item.title || '') : (item.name_en || item.name || '');

  document.getElementById('modalContainer').classList.add('modal-md');
  document.getElementById('modalContainer').classList.remove('modal-xl', 'modal-lg');
  document.getElementById('modalTitle').textContent = `✏️ ${t('edit')}: ${getOrgTypeLabel(type)}`;
  document.getElementById('modalBody').innerHTML = `
    <div class="space-y-3">
      <div><label class="text-sm font-medium">${t('code')} <span class="text-red-500">*</span></label><input id="org_code" class="input" value="${escapeHtml(item.code || '')}"></div>
      <div><label class="text-sm font-medium">${isKm ? 'ឈ្មោះ (ភាសាខ្មែរ)' : 'Name (Khmer)'} <span class="text-red-500">*</span></label><input id="org_name_km" class="input" value="${escapeHtml(valKm)}"></div>
      <div><label class="text-sm font-medium">${isKm ? 'ឈ្មោះ (ភាសាអង់គ្លេស)' : 'Name (English)'}</label><input id="org_name_en" class="input" value="${escapeHtml(valEn)}"></div>
    </div>
    <div class="flex justify-end gap-2 mt-6 pt-4 border-t">
      <button onclick="closeModal()" class="btn btn-secondary">${t('cancel')}</button>
      <button onclick="saveEditOrg('${type}', ${id})" class="btn btn-primary">💾 ${t('save')}</button>
    </div>
  `;
  openModal();
}

function openOrgModal(type) {
  const isKm = currentLang === 'km';
  const placeholders = {
    company: 'Sokan Transport Co., Ltd.',
    branch: 'Phnom Penh Branch',
    department: 'Human Resources',
    division: 'Recruitment',
    team: 'Team A',
    position: 'HR Manager'
  };
  document.getElementById('modalContainer').classList.add('modal-md');
  document.getElementById('modalContainer').classList.remove('modal-xl', 'modal-lg');
  document.getElementById('modalTitle').textContent = `➕ ${t('add')} ${getOrgTypeLabel(type)}`;
  document.getElementById('modalBody').innerHTML = `
    <div class="space-y-3">
      <div>
        <label class="text-sm font-medium">${t('code')} <span class="text-red-500">*</span></label>
        <input id="org_code" class="input" placeholder="${type.toUpperCase()}-001" maxlength="20">
      </div>
      <div>
        <label class="text-sm font-medium">${isKm ? 'ឈ្មោះ (ភាសាខ្មែរ)' : 'Name (Khmer)'} <span class="text-red-500">*</span></label>
        <input id="org_name_km" class="input" placeholder="${placeholders[type] || ''}" maxlength="100">
      </div>
      <div>
        <label class="text-sm font-medium">${isKm ? 'ឈ្មោះ (ភាសាអង់គ្លេស)' : 'Name (English)'}</label>
        <input id="org_name_en" class="input" placeholder="${placeholders[type] || ''}" maxlength="100">
      </div>
    </div>
    <div class="flex justify-end gap-2 mt-6 pt-4 border-t">
      <button onclick="closeModal()" class="btn btn-secondary">${t('cancel')}</button>
      <button onclick="saveOrg('${type}')" class="btn btn-primary">💾 ${t('save')}</button>
    </div>
  `;
  openModal();
  setTimeout(() => document.getElementById('org_code')?.focus(), 100);
}

function saveEditOrg(type, id) {
  const map = { company: DB.companies, branch: DB.branches, department: DB.departments, division: DB.divisions, team: DB.teams, position: DB.positions };
  const item = map[type]?.find(x => x.id === id);
  if (!item) return;

  const code = document.getElementById('org_code').value.trim();
  const nameKm = document.getElementById('org_name_km').value.trim();
  const nameEn = document.getElementById('org_name_en').value.trim() || nameKm;
  if (!code || !nameKm) return toast('❌ ' + t('fillRequired'), 'error');

  item.code = code;
  if (type === 'position') {
    item.title = nameKm;
    item.title_km = nameKm;
    item.title_en = nameEn;
  } else {
    item.name = nameKm;
    item.name_km = nameKm;
    item.name_en = nameEn;
  }

  logAudit(currentUser.id, 'UPDATE_' + type.toUpperCase(), 'organization', id, nameKm);
  saveDB(); closeModal();
  if (type === 'position') renderPositions();
  else renderOrganization();
  toast('✅ ' + t('updatedMsg'));
}

function deleteOrg(type, id) {
  if (!confirm(t('deleteConfirm'))) return;
  const map = { company: DB.companies, branch: DB.branches, department: DB.departments, division: DB.divisions, team: DB.teams, position: DB.positions };
  if (map[type]) {
    const idx = map[type].findIndex(x => x.id === id);
    if (idx >= 0) map[type].splice(idx, 1);
    logAudit(currentUser.id, 'DELETE_' + type.toUpperCase(), 'organization', id, null);
    saveDB();
    if (type === 'position') renderPositions();
    else renderOrganization();
    toast('🗑️ ' + t('deletedMsg'));
  }
}
// =====================================================
// ✅ ORGANIZATION PDF (HTML Print - Khmer Font)
// =====================================================
function exportOrgPDF(type) {
  if (!DB.departments.length && !DB.branches.length && !DB.companies.length) {
    toast('❌ គ្មានទិន្នន័យ', 'error');
    return;
  }
  
  const printWindow = window.open('', '_blank');
  if (!printWindow) {
    toast('❌ Browser បិទ Popup', 'error');
    return;
  }
  
  // ✅ រៀបចំ Data
  const companies = DB.companies || [];
  const branches = DB.branches || [];
  const departments = DB.departments || [];
  const positions = DB.positions || [];
  
  // ✅ Departments Rows
  const deptRows = departments.map((d, idx) => {
    const empCount = DB.employees.filter(e => e.department_id === d.id).length;
    return `
      <tr>
        <td>${String(idx + 1).padStart(2, '0')}</td>
        <td>${escapeHtml(d.code || '')}</td>
        <td class="name">${escapeHtml(d.name || '')}</td>
        <td class="money">${empCount}</td>
      </tr>
    `;
  }).join('');
  
  // ✅ Branches Rows
  const branchRows = branches.map((b, idx) => {
    const empCount = DB.employees.filter(e => e.branch_id === b.id).length;
    const deptCount = departments.filter(d => d.branch_id === b.id).length;
    return `
      <tr>
        <td>${String(idx + 1).padStart(2, '0')}</td>
        <td>${escapeHtml(b.code || '')}</td>
        <td class="name">${escapeHtml(b.name || '')}</td>
        <td class="name">${escapeHtml(b.address || '')}</td>
        <td class="money">${deptCount}</td>
        <td class="money">${empCount}</td>
      </tr>
    `;
  }).join('');
  
  // ✅ Positions Rows
  const posRows = positions.map((p, idx) => {
    const empCount = DB.employees.filter(e => e.position_id === p.id).length;
    return `
      <tr>
        <td>${String(idx + 1).padStart(2, '0')}</td>
        <td>${escapeHtml(p.code || '')}</td>
        <td class="name">${escapeHtml(p.title || '')}</td>
        <td class="money">${empCount}</td>
      </tr>
    `;
  }).join('');
  
  const html = `
    <!DOCTYPE html>
    <html lang="km">
    <head>
      <meta charset="UTF-8">
      <title>Organization Report</title>
      <link href="https://fonts.googleapis.com/css2?family=Moul&family=Siemreap&display=swap" rel="stylesheet">
      <style>
        @page { size: A4 portrait; margin: 10mm; }
        * { box-sizing: border-box; }
        body {
          font-family: 'Siemreap', sans-serif;
          margin: 0; padding: 15px;
          color: #1e293b; font-size: 11px;
        }
        
        /* ✅ Header */
        .header {
          display: flex; justify-content: space-between;
          align-items: flex-start; margin-bottom: 12px;
          padding-bottom: 10px; border-bottom: 2px solid #1e40af;
          min-height: 90px;
        }
        .header-left {
          display: flex; flex-direction: column;
          align-items: center; text-align: center; width: 220px;
        }
        .logo-box {
          width: 65px; height: 65px;
          display: flex; align-items: center; justify-content: center;
          margin-bottom: 5px;
        }
        .logo-box img { width: 100%; height: 100%; object-fit: contain; }
        .company-info { text-align: center; width: 100%; }
        
        /* ✅ Khmer OS Muol Light */
        .company-name-kh {
          font-family: 'Moul', serif; font-size: 11px;
          color: #1e40af; margin: 0; line-height: 1.5; white-space: nowrap;
        }
        .company-name-en {
          font-family: 'Moul', serif; font-size: 9px;
          color: #1e40af; margin: 3px 0 0; white-space: nowrap;
        }
        .header-right {
          text-align: center; font-family: 'Moul', serif;
          font-size: 12px; line-height: 1.8;
          color: #1e40af; padding-top: 6px;
        }
        
        /* ✅ Title */
        .title {
          font-family: 'Moul', serif; font-size: 16px;
          margin: 12px 0 3px; text-align: center; color: #1e40af;
        }
        .subtitle {
          font-family: 'Moul', serif; font-size: 11px;
          margin: 0 0 15px; text-align: center; color: #1e40af;
        }
        
        /* ✅ Section */
        .section {
          margin-bottom: 20px;
        }
        .section-title {
          font-family: 'Moul', serif;
          font-size: 13px;
          color: #1e40af;
          margin: 0 0 10px;
          padding: 8px 12px;
          background: #eff6ff;
          border-left: 4px solid #1e40af;
          border-radius: 4px;
        }
        
        /* ✅ Table */
        table {
          width: 100%;
          border-collapse: collapse;
          font-family: 'Siemreap', sans-serif;
          font-size: 11px;
        }
        th, td {
          border: 1px solid #333;
          padding: 6px 8px;
          text-align: center;
          vertical-align: middle;
        }
        th {
          background: #1e40af;
          color: white;
          font-family: 'Moul', serif;
          font-size: 10px;
          line-height: 1.4;
        }
        td.name { text-align: left; padding-left: 8px; }
        td.money { text-align: right; padding-right: 8px; font-weight: 600; }
        
        /* ✅ Stats Grid */
        .stats-grid {
          display: grid;
          grid-template-columns: repeat(4, 1fr);
          gap: 10px;
          margin-bottom: 15px;
        }
        .stat-card {
          background: #f8fafc;
          border: 1px solid #e2e8f0;
          border-radius: 6px;
          padding: 10px;
          text-align: center;
        }
        .stat-value {
          font-family: 'Moul', serif;
          font-size: 18px;
          color: #1e40af;
          font-weight: bold;
        }
        .stat-label {
          font-family: 'Siemreap', sans-serif;
          font-size: 9px;
          color: #64748b;
          margin-top: 3px;
        }
        
        /* ✅ Footer */
        .footer {
          margin-top: 25px;
          display: flex;
          justify-content: space-around;
          font-family: 'Siemreap', sans-serif;
          font-size: 11px;
        }
        .signature-box {
          text-align: center;
          width: 200px;
        }
        .signature-line {
          border-top: 1px solid #333;
          margin-top: 50px;
          padding-top: 5px;
        }
        
        .footer-note {
          text-align: center;
          margin-top: 20px;
          font-family: 'Siemreap', sans-serif;
          font-size: 9px;
          color: #94a3b8;
        }
        
        /* ✅ Buttons */
        .no-print {
          text-align: center; margin-top: 25px;
          padding-top: 15px; border-top: 1px dashed #cbd5e1;
        }
        .btn-print {
          padding: 12px 30px; font-size: 14px; cursor: pointer;
          background: #1e40af; color: white; border: none;
          border-radius: 8px; font-family: 'Siemreap', sans-serif;
          margin: 0 5px;
        }
        .btn-close {
          padding: 12px 30px; font-size: 14px; cursor: pointer;
          background: #64748b; color: white; border: none;
          border-radius: 8px; font-family: 'Siemreap', sans-serif;
          margin: 0 5px;
        }
        @media print { .no-print { display: none; } body { padding: 0; } }
      </style>
    </head>
    <body>
      <!-- ✅ Header -->
      <div class="header">
        <div class="header-left">
          <div class="logo-box">
            ${DB.settings.companyLogo ? `<img src="${DB.settings.companyLogo}">` : ''}
          </div>
          <div class="company-info">
            <div class="company-name-kh">ក្រុមហ៊ុន សុកន ត្រេនស្ព័ត ឯ.ក</div>
            <div class="company-name-en">SOKAN TRANSPORT PTE., LTD.</div>
          </div>
        </div>
        <div class="header-right">
          <div>ព្រះរាជាណាចក្រកម្ពុជា</div>
          <div>ជាតិ សាសនា ព្រះមហាក្សត្រ</div>
        </div>
      </div>
      
      <!-- ✅ Title -->
      <div class="title">រចនាសម្ព័ន្ធអង្គភាព</div>
      <div class="subtitle">Organization Structure Report</div>
      
      <!-- ✅ Statistics -->
      <div class="stats-grid">
        <div class="stat-card">
          <div class="stat-value">${companies.length}</div>
          <div class="stat-label">ក្រុមហ៊ុន</div>
        </div>
        <div class="stat-card">
          <div class="stat-value">${branches.length}</div>
          <div class="stat-label">សាខា</div>
        </div>
        <div class="stat-card">
          <div class="stat-value">${departments.length}</div>
          <div class="stat-label">ផ្នែក</div>
        </div>
        <div class="stat-card">
          <div class="stat-value">${positions.length}</div>
          <div class="stat-label">មុខតំណែង</div>
        </div>
      </div>
      
      <!-- ✅ Departments Table -->
      <div class="section">
        <div class="section-title">🏢 បញ្ជីផ្នែក (Departments)</div>
        <table>
          <thead>
            <tr>
              <th style="width: 50px;">ល.រ</th>
              <th style="width: 100px;">កូដ</th>
              <th>ឈ្មោះផ្នែក</th>
              <th style="width: 100px;">បុគ្គលិក</th>
            </tr>
          </thead>
          <tbody>
            ${deptRows || '<tr><td colspan="4" style="text-align: center; color: #94a3b8;">មិនមានទិន្នន័យ</td></tr>'}
          </tbody>
        </table>
      </div>
      
      <!-- ✅ Branches Table -->
      <div class="section">
        <div class="section-title">🏬 បញ្ជីសាខា (Branches)</div>
        <table>
          <thead>
            <tr>
              <th style="width: 50px;">ល.រ</th>
              <th style="width: 80px;">កូដ</th>
              <th>ឈ្មោះសាខា</th>
              <th>អាសយដ្ឋាន</th>
              <th style="width: 80px;">ផ្នែក</th>
              <th style="width: 80px;">បុគ្គលិក</th>
            </tr>
          </thead>
          <tbody>
            ${branchRows || '<tr><td colspan="6" style="text-align: center; color: #94a3b8;">មិនមានទិន្នន័យ</td></tr>'}
          </tbody>
        </table>
      </div>
      
      <!-- ✅ Positions Table -->
      <div class="section">
        <div class="section-title">💼 បញ្ជីមុខតំណែង (Positions)</div>
        <table>
          <thead>
            <tr>
              <th style="width: 50px;">ល.រ</th>
              <th style="width: 100px;">កូដ</th>
              <th>ចំណងជើង</th>
              <th style="width: 100px;">បុគ្គលិក</th>
            </tr>
          </thead>
          <tbody>
            ${posRows || '<tr><td colspan="4" style="text-align: center; color: #94a3b8;">មិនមានទិន្នន័យ</td></tr>'}
          </tbody>
        </table>
      </div>
      
      <!-- ✅ Signatures -->
      <div class="footer">
        <div class="signature-box">
          <div>ហត្ថលេខាអ្នករៀបចំ</div>
          <div class="signature-line"></div>
        </div>
        <div class="signature-box">
          <div>ហត្ថលេខានាយក</div>
          <div class="signature-line"></div>
        </div>
      </div>
      
      <div class="footer-note">
        បង្កើតនៅ ថ្ងៃទី ${new Date().getDate()} ខែ ${new Date().getMonth()+1} ឆ្នាំ ${new Date().getFullYear()}
      </div>
      
      <!-- ✅ Buttons -->
      <div class="no-print">
        <button onclick="window.print()" class="btn-print">🖨️ បោះពុម្ព / Save as PDF</button>
        <button onclick="window.close()" class="btn-close">✖️ បិទ</button>
      </div>
    </body>
    </html>
  `;
  
  printWindow.document.write(html);
  printWindow.document.close();
  toast('🖨️ ចុច Print ដើម្បី Save as PDF');
}

function exportAssetsPDF() {
  const { jsPDF } = window.jspdf;
  const doc = new jsPDF('l', 'mm', 'a4');
  doc.setFillColor(37, 99, 235);
  doc.rect(0, 0, 297, 20, 'F');
  doc.setTextColor(255,255,255);
  doc.setFontSize(16);
  doc.text('ASSETS LIST', 148, 14, { align: 'center' });
  const rows = DB.assets.map(a => [a.code, a.name, a.category || '-', a.value, a.status]);
  doc.autoTable({
    startY: 25,
    head: [['Code', 'Name', 'Category', 'Value ($)', 'Status']],
    body: rows,
    theme: 'grid',
    headStyles: { fillColor: [37, 99, 235] }
  });
  doc.save('Assets.pdf');
  toast('📕 PDF downloaded');
}

function exportContractsPDF() {
  const { jsPDF } = window.jspdf;
  const doc = new jsPDF('l', 'mm', 'a4');
  doc.setFillColor(37, 99, 235);
  doc.rect(0, 0, 297, 20, 'F');
  doc.setTextColor(255,255,255);
  doc.setFontSize(16);
  doc.text('CONTRACTS LIST', 148, 14, { align: 'center' });
  const rows = DB.contracts.map(c => [c.code, c.title, c.type || '-', c.value, c.status]);
  doc.autoTable({
    startY: 25,
    head: [['Code', 'Title', 'Type', 'Value ($)', 'Status']],
    body: rows,
    theme: 'grid',
    headStyles: { fillColor: [37, 99, 235] }
  });
  doc.save('Contracts.pdf');
  toast('📕 PDF downloaded');
}

function exportInventoryPDF() {
  const { jsPDF } = window.jspdf;
  const doc = new jsPDF('l', 'mm', 'a4');
  doc.setFillColor(37, 99, 235);
  doc.rect(0, 0, 297, 20, 'F');
  doc.setTextColor(255,255,255);
  doc.setFontSize(16);
  doc.text('INVENTORY LIST', 148, 14, { align: 'center' });
  const rows = DB.inventory.map(i => [i.code, i.name, i.quantity, i.min_stock, i.unit_price, (i.quantity * i.unit_price).toFixed(2)]);
  doc.autoTable({
    startY: 25,
    head: [['Code', 'Name', 'Qty', 'Min', 'Price ($)', 'Total ($)']],
    body: rows,
    theme: 'grid',
    headStyles: { fillColor: [37, 99, 235] }
  });
  doc.save('Inventory.pdf');
  toast('📕 PDF downloaded');
}

function exportSuppliersPDF() {
  const { jsPDF } = window.jspdf;
  const doc = new jsPDF('l', 'mm', 'a4');
  doc.setFillColor(37, 99, 235);
  doc.rect(0, 0, 297, 20, 'F');
  doc.setTextColor(255,255,255);
  doc.setFontSize(16);
  doc.text('SUPPLIERS LIST', 148, 14, { align: 'center' });
  const rows = DB.suppliers.map(s => [s.code, s.name, s.phone || '-', s.email || '-', s.status]);
  doc.autoTable({
    startY: 25,
    head: [['Code', 'Name', 'Phone', 'Email', 'Status']],
    body: rows,
    theme: 'grid',
    headStyles: { fillColor: [37, 99, 235] }
  });
  doc.save('Suppliers.pdf');
  toast('📕 PDF downloaded');
}
function saveOrg(type) {
  const code = document.getElementById('org_code').value.trim();
  const nameKm = document.getElementById('org_name_km').value.trim();
  const nameEn = document.getElementById('org_name_en').value.trim() || nameKm;
  if (!code || !nameKm) return toast('❌ ' + t('fillRequired'), 'error');

  if (type === 'company') DB.companies.push({ id: DB.nextId.company++, code, name: nameKm, name_km: nameKm, name_en: nameEn, status: 'active' });
  else if (type === 'branch') DB.branches.push({ id: DB.nextId.branch++, company_id: 1, code, name: nameKm, name_km: nameKm, name_en: nameEn, status: 'active' });
  else if (type === 'department') DB.departments.push({ id: DB.nextId.dept++, company_id: 1, branch_id: 1, code, name: nameKm, name_km: nameKm, name_en: nameEn, manager_id: null, status: 'active' });
  else if (type === 'division') DB.divisions.push({ id: DB.nextId.div++, code, name: nameKm, name_km: nameKm, name_en: nameEn });
  else if (type === 'team') DB.teams.push({ id: DB.nextId.team++, code, name: nameKm, name_km: nameKm, name_en: nameEn });
  else if (type === 'position') DB.positions.push({ id: DB.nextId.pos++, code, title: nameKm, title_km: nameKm, title_en: nameEn, department_id: null, grade_id: 3, level: 3 });

  saveDB(); closeModal();
  if (type === 'position') renderPositions();
  else renderOrganization();
  toast('✅ ' + t('addedMsg'));
}

function openGradeModal(id = null) {
  const g = id ? DB.jobGrades.find(x => x.id === id) : null;
  const isKm = currentLang === 'km';
  document.getElementById('modalContainer').classList.add('modal-md');
  document.getElementById('modalContainer').classList.remove('modal-xl', 'modal-lg');
  document.getElementById('modalTitle').textContent = g ? `✏️ ${t('edit')} ${t('jobGrades')}` : `➕ ${t('add')} ${t('jobGrades')}`;
  document.getElementById('modalBody').innerHTML = `
    <div class="grid grid-cols-2 gap-4">
      <div><label class="text-sm font-medium">${t('code')} <span class="text-red-500">*</span></label><input id="g_code" class="input" value="${g ? escapeHtml(g.code) : ''}" placeholder="G7"></div>
      <div><label class="text-sm font-medium">${isKm ? 'ឈ្មោះ (ខ្មែរ)' : 'Name (Khmer)'} <span class="text-red-500">*</span></label><input id="g_name_km" class="input" value="${g ? escapeHtml(g.name_km || g.name) : ''}" placeholder="Executive"></div>
      <div><label class="text-sm font-medium">${isKm ? 'ឈ្មោះ (អង់គ្លេស)' : 'Name (English)'}</label><input id="g_name_en" class="input" value="${g ? escapeHtml(g.name_en || g.name) : ''}" placeholder="Executive"></div>
      <div><label class="text-sm font-medium">${t('posLevel')}</label><input id="g_level" type="number" class="input" value="${g ? g.level : 7}" min="1"></div>
      <div><label class="text-sm font-medium">${t('gradeMinSalary')} ($)</label><input id="g_min" type="number" class="input" value="${g ? g.min_salary : 0}" min="0"></div>
      <div><label class="text-sm font-medium">${t('gradeMaxSalary')} ($)</label><input id="g_max" type="number" class="input" value="${g ? g.max_salary : 0}" min="0"></div>
    </div>
    <div class="flex justify-end gap-2 mt-6 pt-4 border-t">
      <button onclick="closeModal()" class="btn btn-secondary">${t('cancel')}</button>
      <button onclick="saveGrade(${id || 'null'})" class="btn btn-primary">💾 ${t('save')}</button>
    </div>
  `;
  openModal();
}

function saveGrade(id) {
  const code = document.getElementById('g_code').value.trim();
  const nameKm = document.getElementById('g_name_km').value.trim();
  const nameEn = document.getElementById('g_name_en').value.trim() || nameKm;
  const level = +document.getElementById('g_level').value || 1;
  const min_salary = +document.getElementById('g_min').value || 0;
  const max_salary = +document.getElementById('g_max').value || 0;

  if (!code || !nameKm) return toast('❌ ' + t('fillRequired'), 'error');
  if (max_salary < min_salary) return toast('❌ Max Salary ≥ Min Salary', 'error');

  if (id) {
    const g = DB.jobGrades.find(x => x.id === id);
    Object.assign(g, { code, name: nameKm, name_km: nameKm, name_en: nameEn, level, min_salary, max_salary });
    logAudit(currentUser.id, 'UPDATE_GRADE', 'organization', id, 'Updated ' + nameKm);
    toast('✅ ' + t('updatedMsg'));
  } else {
    DB.jobGrades.push({ id: DB.nextId.grade++, code, name: nameKm, name_km: nameKm, name_en: nameEn, level, min_salary, max_salary });
    logAudit(currentUser.id, 'CREATE_GRADE', 'organization', null, 'Created ' + nameKm);
    toast('✅ ' + t('addedMsg'));
  }
  saveDB(); closeModal(); renderPositions();
}
function editGrade(id) { openGradeModal(id); }
function deleteGrade(id) {
  const g = DB.jobGrades.find(x => x.id === id);
  if (!g) return;
  if (!confirm(`${t('delete')} "${locName(g)}"?`)) return;
  DB.jobGrades = DB.jobGrades.filter(x => x.id !== id);
  logAudit(currentUser.id, 'DELETE_GRADE', 'organization', id, 'Deleted ' + g.name);
  saveDB(); renderPositions(); toast('🗑️ ' + t('deletedMsg'));
}

function renderPositions() {
  document.getElementById('pageContent').innerHTML = `
    <div class="grid grid-cols-1 lg:grid-cols-2 gap-6">
      <div class="card">
        <div class="flex justify-between items-center mb-3">
          <h3 class="font-bold">💼 ${t('positions')}</h3>
          <button onclick="openOrgModal('position')" class="btn btn-primary btn-sm">+ ${t('add')}</button>
        </div>
        <table class="w-full text-sm">
          <thead class="bg-slate-50"><tr>
            <th class="text-left p-3">${t('empCode')}</th>
            <th class="text-left p-3">${t('posTitle')}</th>
            <th class="text-right p-3">${t('posCount')}</th>
            <th class="text-right p-3">${t('actions')}</th>
          </tr></thead>
          <tbody>
            ${DB.positions.map(p => `
              <tr class="border-b table-row">
                <td class="p-3 font-mono text-xs">${escapeHtml(p.code)}</td>
                <td class="p-3">${escapeHtml(locTitle(p))}</td>
                <td class="p-3 text-right font-bold">${DB.employees.filter(e => e.position_id === p.id).length}</td>
                <td class="p-3 text-right">
                  <button onclick="editOrg('position', ${p.id})" class="text-amber-600 hover:bg-amber-50 px-2 py-1 rounded text-xs" title="${t('edit')}">✏️</button>
                  <button onclick="deleteOrg('position', ${p.id})" class="text-red-600 hover:bg-red-50 px-2 py-1 rounded text-xs" title="${t('delete')}">🗑️</button>
                </td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
      <div class="card">
        <div class="flex justify-between items-center mb-3">
          <h3 class="font-bold">📊 ${t('jobGrades')}</h3>
          <button onclick="openGradeModal()" class="btn btn-primary btn-sm">+ ${t('add')}</button>
        </div>
        <div class="space-y-2">
          ${DB.jobGrades.map(g => `
            <div class="flex items-center justify-between p-3 border rounded-lg">
              <div class="flex items-center gap-3">
                <div class="w-12 h-12 bg-gradient-to-br from-blue-500 to-indigo-600 text-white rounded-lg flex items-center justify-center font-bold">${escapeHtml(g.code)}</div>
                <div><div class="font-medium">${escapeHtml(locName(g))}</div><div class="text-xs text-slate-500">${t('posLevel')} ${g.level}</div></div>
              </div>
              <div class="text-right flex items-center gap-2">
                <div class="font-bold text-green-600">$${g.min_salary} - $${g.max_salary}</div>
                <button onclick="editGrade(${g.id})" class="text-amber-600 hover:bg-amber-50 px-2 py-1 rounded text-xs" title="${t('edit')}">✏️</button>
                <button onclick="deleteGrade(${g.id})" class="text-red-600 hover:bg-red-50 px-2 py-1 rounded text-xs" title="${t('delete')}">🗑️</button>
              </div>
            </div>
          `).join('')}
        </div>
      </div>
    </div>
  `;
}
// =====================================================
// ATTENDANCE
// =====================================================
function renderAttendance() {
  const today = new Date().toISOString().split('T')[0];
  document.getElementById('pageContent').innerHTML = `
    <div class="card">
      <div class="flex flex-wrap justify-between items-center gap-3 mb-4">
        <div class="flex gap-2 flex-wrap">
          <input type="date" id="attDate" value="${today}" onchange="renderAttTable()" class="input" style="width:180px;">
          <button onclick="bulkCheckIn()" class="btn btn-success">${t('attCheckInAll')}</button>
          <button onclick="bulkCheckOut()" class="btn btn-warning">${t('attCheckOutAll')}</button>
        </div>
        <div class="flex gap-2">
          <button onclick="exportAttendanceReportExcel()" class="btn btn-secondary">${t('excelBtn')}</button>
          <button onclick="exportAttendanceReportPDF2()" class="btn btn-secondary">${t('pdfBtn')}</button>
        </div>
      </div>
      <div class="overflow-x-auto">
        <table class="w-full text-sm">
          <thead class="bg-slate-50"><tr>
            <th class="text-left p-3">${t('attEmployee')}</th>
            <th class="text-left p-3">${t('attDepartment')}</th>
            <th class="text-left p-3">${t('attCheckIn')}</th>
            <th class="text-left p-3">${t('attCheckOut')}</th>
            <th class="text-left p-3">${t('attLate')}</th>
            <th class="text-left p-3">${t('attOT')}</th>
            <th class="text-left p-3">${t('status')}</th>
            <th class="text-right p-3">${t('actions')}</th>
          </tr></thead>
          <tbody id="attTableBody"></tbody>
        </table>
      </div>
    </div>
  `;
  renderAttTable();
}

function renderAttTable() {
  const date = document.getElementById('attDate').value;
  document.getElementById('attTableBody').innerHTML = DB.employees
  .filter(e => ['active','probation','on_leave'].includes(e.status))
  .map(e => {
    const a = DB.attendance.find(x => x.employee_id === e.id && x.work_date === date);
    return `<tr class="border-b table-row">
      <td class="p-3">${escapeHtml(e.full_name)} <span class="text-xs text-slate-400">(${escapeHtml(e.employee_id || e.code)})</span></td>
      <td class="p-3">${escapeHtml(getDeptName(e.department_id))}</td>
      <td class="p-3 font-mono">${a?.check_in || '-'}</td>
      <td class="p-3 font-mono">${a?.check_out || '-'}</td>
      <td class="p-3">${a?.late_minutes || 0}</td>
      <td class="p-3">${a?.overtime_minutes || 0}</td>
      <td class="p-3">${a ? statusBadge(a.status) : '<span class="badge badge-gray">-</span>'}</td>
      <td class="p-3 text-right">
        <button onclick="editAttendance(${e.id}, '${date}')" class="text-amber-600 hover:bg-amber-50 px-2 py-1 rounded text-xs" title="${t('edit')}">✏️</button>
        <button onclick="manualCheckIn(${e.id}, '${date}')" class="text-green-600 hover:bg-green-50 px-2 py-1 rounded text-xs">${t('attCheckIn')}</button>
        <button onclick="manualCheckOut(${e.id}, '${date}')" class="text-red-600 hover:bg-red-50 px-2 py-1 rounded text-xs">${t('attCheckOut')}</button>
      </td>
    </tr>`;
  }).join('') || `<tr><td colspan="8" class="text-center p-8 text-slate-400">${t('empNoData')}</td></tr>`;
}

function editAttendance(empId, date) {
  const a = DB.attendance.find(x => x.employee_id === empId && x.work_date === date);
  const emp = DB.employees.find(e => e.id === empId);
  document.getElementById('modalContainer').classList.add('modal-md');
  document.getElementById('modalContainer').classList.remove('modal-xl', 'modal-lg');
  document.getElementById('modalTitle').textContent = `✏️ ${t('edit')} ${t('attendance')} - ${emp.full_name}`;
  document.getElementById('modalBody').innerHTML = `
    <div class="space-y-3">
      <div class="text-sm text-slate-500">${t('date')}: <b>${date}</b></div>
      <div><label class="text-sm font-medium">${t('attCheckIn')}</label><input id="att_in" type="time" class="input" value="${a?.check_in || ''}"></div>
      <div><label class="text-sm font-medium">${t('attCheckOut')}</label><input id="att_out" type="time" class="input" value="${a?.check_out || ''}"></div>
      <div><label class="text-sm font-medium">${t('status')}</label>
        <select id="att_status" class="input">
          <option value="present" ${a?.status==='present'?'selected':''}>${t('stPresent')}</option>
          <option value="late" ${a?.status==='late'?'selected':''}>${t('stLate')}</option>
          <option value="absent" ${a?.status==='absent'?'selected':''}>${t('stAbsent')}</option>
        </select>
      </div>
    </div>
    <div class="flex justify-end gap-2 mt-6 pt-4 border-t">
      <button onclick="closeModal()" class="btn btn-secondary">${t('cancel')}</button>
      <button onclick="saveAttendance(${empId}, '${date}', ${a?.id || 'null'})" class="btn btn-primary">💾 ${t('save')}</button>
    </div>
  `;
  openModal();
}

function saveAttendance(empId, date, id) {
  const data = {
    check_in: document.getElementById('att_in').value || null,
    check_out: document.getElementById('att_out').value || null,
    status: document.getElementById('att_status').value
  };
  if (id) {
    Object.assign(DB.attendance.find(a => a.id === id), data);
  } else {
    DB.attendance.push({ id: DB.nextId.att++, employee_id: empId, work_date: date, ...data, late_minutes: 0, overtime_minutes: 0 });
  }
  saveDB(); closeModal(); renderAttTable(); toast('✅ ' + t('savedMsg'));
}

function manualCheckIn(empId, date) {
  const time = new Date().toTimeString().slice(0, 5);
  let a = DB.attendance.find(x => x.employee_id === empId && x.work_date === date);
  if (a) { a.check_in = time; a.status = 'present'; }
  else { DB.attendance.push({ id: DB.nextId.att++, employee_id: empId, work_date: date, check_in: time, check_out: null, status: 'present', late_minutes: 0, overtime_minutes: 0 }); }
  saveDB(); renderAttTable(); toast('✅ ' + t('attCheckIn'));
}

function manualCheckOut(empId, date) {
  const time = new Date().toTimeString().slice(0, 5);
  const a = DB.attendance.find(x => x.employee_id === empId && x.work_date === date);
  if (!a) return toast(currentLang === 'km' ? '❌ ត្រូវ Check In មុន' : '❌ Please Check In first', 'error');
  a.check_out = time;
  saveDB(); renderAttTable(); toast('✅ ' + t('attCheckOut'));
}

function bulkCheckIn() {
  if (!confirm(t('attCheckInAll') + '?')) return;
  const date = document.getElementById('attDate').value;
  const time = new Date().toTimeString().slice(0, 5);
  DB.employees.filter(e => ['active','probation','on_leave'].includes(e.status)).forEach(emp => {
    let a = DB.attendance.find(x => x.employee_id === emp.id && x.work_date === date);
    if (!a) {
      DB.attendance.push({ id: DB.nextId.att++, employee_id: emp.id, work_date: date, check_in: time, check_out: null, status: 'present', late_minutes: 0, overtime_minutes: 0 });
    }
  });
  saveDB(); renderAttTable(); toast('✅ ' + t('attCheckInAll'));
}

function bulkCheckOut() {
  if (!confirm(t('attCheckOutAll') + '?')) return;
  const date = document.getElementById('attDate').value;
  const time = new Date().toTimeString().slice(0, 5);
  DB.employees.forEach(emp => {
    let a = DB.attendance.find(x => x.employee_id === emp.id && x.work_date === date);
    if (a && a.check_in) a.check_out = time;
  });
  saveDB(); renderAttTable(); toast('✅ ' + t('attCheckOutAll'));
}

function exportAttendanceReportExcel() {
  const date = document.getElementById('attDate')?.value || new Date().toISOString().split('T')[0];
  const employees = DB.employees.filter(e => ['active','probation','on_leave'].includes(e.status));
  if (!employees.length) { toast('❌ ' + t('empNoData'), 'error'); return; }

  const isKm = currentLang === 'km';
  const headerRow = isKm
    ? ['ល.រ', 'អត្តលេខ', 'ឈ្មោះបុគ្គលិក', 'ផ្នែក', 'មុខតំណែង', 'ម៉ោងចូល', 'ម៉ោងចេញ', 'យឺត (នាទី)', 'ថែមម៉ោង (នាទី)', 'ស្ថានភាព']
    : ['No.', 'Employee ID', 'Employee Name', 'Department', 'Position', 'Check In', 'Check Out', 'Late (min)', 'OT (min)', 'Status'];

  const statusText = s => s === 'present' ? t('stPresent') : s === 'late' ? t('stLate') : s === 'absent' ? t('stAbsent') : '-';

  const dataRows = employees.map((e, idx) => {
    const a = DB.attendance.find(x => x.employee_id === e.id && x.work_date === date);
    return [
      String(idx + 1).padStart(2, '0'),
      e.employee_id || e.code || '',
      e.full_name || '',
      getDeptName(e.department_id),
      getPosName(e.position_id),
      a?.check_in || '-',
      a?.check_out || '-',
      a?.late_minutes || 0,
      a?.overtime_minutes || 0,
      statusText(a?.status)
    ];
  });

  const stats = {
    present: DB.attendance.filter(a => a.work_date === date && a.status === 'present').length,
    late: DB.attendance.filter(a => a.work_date === date && a.status === 'late').length,
    absent: DB.attendance.filter(a => a.work_date === date && a.status === 'absent').length,
    total: employees.length
  };

  const wsData = [
    [DB.settings.companyName || 'ក្រុមហ៊ុន សុកន ត្រេនស្ព័ត ឯ.ក'],
    [DB.settings.companyNameEn || 'SOKAN TRANSPORT PTE., LTD.'],
    [isKm ? 'របាយការណ៍វត្តមានបុគ្គលិក' : 'Daily Attendance Report'],
    [`${t('date')}: ${date}`],
    [`${t('total')}: ${stats.total} | ${t('stPresent')}: ${stats.present} | ${t('stLate')}: ${stats.late} | ${t('stAbsent')}: ${stats.absent}`],
    [],
    headerRow,
    ...dataRows
  ];

  const ws = XLSX.utils.aoa_to_sheet(wsData);
  ws['!cols'] = [{ wch: 6 }, { wch: 14 }, { wch: 25 }, { wch: 28 }, { wch: 30 }, { wch: 12 }, { wch: 12 }, { wch: 12 }, { wch: 12 }, { wch: 14 }];
  ws['!merges'] = [0,1,2,3,4].map(r => ({ s: { r, c: 0 }, e: { r, c: 9 } }));
  ws['!rows'] = [{ hpt: 25 }, { hpt: 22 }, { hpt: 22 }, { hpt: 20 }, { hpt: 20 }, { hpt: 5 }, { hpt: 30 }, ...dataRows.map(() => ({ hpt: 25 }))];

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, `Attendance ${date}`);
  XLSX.writeFile(wb, `Attendance_Report_${date}.xlsx`);
  toast('📊 ' + t('excelBtn'));
}

// =====================================================
// ✅ ATTENDANCE REPORT - PDF (HTML Print)
// =====================================================
function exportAttendanceReportPDF2() {
  const date = document.getElementById('attDate')?.value || new Date().toISOString().split('T')[0];
  
  const employees = DB.employees.filter(e => ['active','probation','on_leave'].includes(e.status));
  
  if (!employees.length) {
    toast('❌ គ្មានទិន្នន័យ', 'error');
    return;
  }
  
  const printWindow = window.open('', '_blank');
  if (!printWindow) {
    toast('❌ Browser បិទ Popup', 'error');
    return;
  }
  
  // ✅ Stats
  const stats = {
    present: DB.attendance.filter(a => a.work_date === date && a.status === 'present').length,
    late: DB.attendance.filter(a => a.work_date === date && a.status === 'late').length,
    absent: DB.attendance.filter(a => a.work_date === date && a.status === 'absent').length,
    total: employees.length
  };
  
  const html = `
    <!DOCTYPE html>
    <html lang="km">
    <head>
      <meta charset="UTF-8">
      <title>Attendance Report - ${date}</title>
      <link href="https://fonts.googleapis.com/css2?family=Moul&family=Siemreap&display=swap" rel="stylesheet">
      <style>
        @page { size: A4 landscape; margin: 8mm; }
        * { box-sizing: border-box; }
        body {
          font-family: 'Siemreap', sans-serif;
          margin: 0; padding: 15px;
          color: #1e293b; font-size: 11px;
        }
        
        /* ✅ Header */
        .header {
          display: flex; justify-content: space-between;
          align-items: flex-start; margin-bottom: 12px;
          padding-bottom: 10px; border-bottom: 2px solid #1e40af;
          min-height: 90px;
        }
        .header-left {
          display: flex; flex-direction: column;
          align-items: center; text-align: center; width: 220px;
        }
        .logo-box {
          width: 65px; height: 65px;
          display: flex; align-items: center; justify-content: center;
          margin-bottom: 5px;
        }
        .logo-box img { width: 100%; height: 100%; object-fit: contain; }
        .company-info { text-align: center; width: 100%; }
        
        /* ✅ Khmer OS Muol Light */
        .company-name-kh {
          font-family: 'Moul', serif; font-size: 11px;
          color: #1e40af; margin: 0; line-height: 1.5; white-space: nowrap;
        }
        .company-name-en {
          font-family: 'Moul', serif; font-size: 9px;
          color: #1e40af; margin: 3px 0 0; white-space: nowrap;
        }
        .header-right {
          text-align: center; font-family: 'Moul', serif;
          font-size: 12px; line-height: 1.8;
          color: #1e40af; padding-top: 6px;
        }
        
        /* ✅ Title */
        .title {
          font-family: 'Moul', serif; font-size: 16px;
          margin: 12px 0 3px; text-align: center; color: #1e40af;
        }
        .subtitle {
          font-family: 'Moul', serif; font-size: 11px;
          margin: 0 0 15px; text-align: center; color: #1e40af;
        }
        
        /* ✅ Stats Grid */
        .stats-grid {
          display: grid;
          grid-template-columns: repeat(4, 1fr);
          gap: 10px;
          margin-bottom: 15px;
        }
        .stat-card {
          border-radius: 6px;
          padding: 10px;
          text-align: center;
          border: 1px solid;
        }
        .stat-blue { background: #eff6ff; border-color: #bfdbfe; }
        .stat-green { background: #f0fdf4; border-color: #bbf7d0; }
        .stat-yellow { background: #fefce8; border-color: #fde68a; }
        .stat-red { background: #fef2f2; border-color: #fecaca; }
        
        .stat-value {
          font-family: 'Moul', serif;
          font-size: 20px;
          font-weight: bold;
          line-height: 1.2;
        }
        .stat-blue .stat-value { color: #1e40af; }
        .stat-green .stat-value { color: #16a34a; }
        .stat-yellow .stat-value { color: #ca8a04; }
        .stat-red .stat-value { color: #dc2626; }
        
        .stat-label {
          font-family: 'Siemreap', sans-serif;
          font-size: 10px;
          color: #64748b;
          margin-top: 3px;
        }
        
        /* ✅ Table */
                table {
          width: 100%; border-collapse: collapse;
          font-family: 'Siemreap', sans-serif;
          font-size: 9px; /* ✅ បង្កើនទំហំអក្សរឱ្យធំជាងមុនបន្តិច ដើម្បីងាយស្រួលអាន */
          table-layout: auto; /* ✅ ឱ្យតារាងបន្ទាត់តាមទំហំអក្សរ */
        }
        th, td {
          border: 1px solid #333; 
          padding: 5px 4px; /* ✅ បង្កើនចន្លោះខាងក្នុងបន្តិច */
          text-align: center; 
          vertical-align: middle;
          word-wrap: break-word; /* ✅ បើពាក្យវែងពេក ឱ្យវាធ្លាក់បន្ទាត់ស្អាត */
        }
        th {
          background: #1e40af; color: white;
          font-family: 'Moul', serif;
          font-size: 8px; /* ✅ ក្បាលតារាងឱ្យតូចបន្តិច ដើម្បីកុំឱ្យវាធំជាងទិន្នន័យ */
          line-height: 1.3;
        }
        td.name { 
          text-align: left; 
          padding-left: 5px; 
          min-width: 120px; /* ✅ កំណត់ឱ្យជួរឈរឈ្មោះ មានទំហំធំជាងគេ */
        }
        
        /* ✅ Status Badge */
        .badge {
          display: inline-block;
          padding: 2px 8px;
          border-radius: 999px;
          font-size: 9px;
          font-weight: 600;
        }
        .badge-present { background: #dcfce7; color: #166534; }
        .badge-late { background: #fef3c7; color: #92400e; }
        .badge-absent { background: #fee2e2; color: #991b1b; }
        
        /* ✅ Footer */
        .footer {
          margin-top: 25px;
          display: flex;
          justify-content: space-around;
          font-family: 'Siemreap', sans-serif;
          font-size: 11px;
        }
        .signature-box {
          text-align: center;
          width: 200px;
        }
        .signature-line {
          border-top: 1px solid #333;
          margin-top: 50px;
          padding-top: 5px;
        }
        
        .footer-note {
          text-align: center;
          margin-top: 20px;
          font-family: 'Siemreap', sans-serif;
          font-size: 9px;
          color: #94a3b8;
        }
        
        .no-print {
          text-align: center; margin-top: 25px;
          padding-top: 15px; border-top: 1px dashed #cbd5e1;
        }
        .btn-print {
          padding: 12px 30px; font-size: 14px; cursor: pointer;
          background: #1e40af; color: white; border: none;
          border-radius: 8px; font-family: 'Siemreap', sans-serif;
          margin: 0 5px;
        }
        .btn-close {
          padding: 12px 30px; font-size: 14px; cursor: pointer;
          background: #64748b; color: white; border: none;
          border-radius: 8px; font-family: 'Siemreap', sans-serif;
          margin: 0 5px;
        }
        @media print { .no-print { display: none; } body { padding: 0; } }
      </style>
    </head>
    <body>
      <!-- ✅ Header -->
      <div class="header">
        <div class="header-left">
          <div class="logo-box">
            ${DB.settings.companyLogo ? `<img src="${DB.settings.companyLogo}">` : ''}
          </div>
          <div class="company-info">
            <div class="company-name-kh">ក្រុមហ៊ុន សុកន ត្រេនស្ព័ត ឯ.ក</div>
            <div class="company-name-en">SOKAN TRANSPORT PTE., LTD.</div>
          </div>
        </div>
        <div class="header-right">
          <div>ព្រះរាជាណាចក្រកម្ពុជា</div>
          <div>ជាតិ សាសនា ព្រះមហាក្សត្រ</div>
        </div>
      </div>
      
      <!-- ✅ Title -->
      <div class="title">របាយការណ៍វត្តមានបុគ្គលិក</div>
      <div class="subtitle">ប្រចាំថ្ងៃទី ${date}</div>
      
      <!-- ✅ Stats -->
      <div class="stats-grid">
        <div class="stat-card stat-blue">
          <div class="stat-value">${stats.total}</div>
          <div class="stat-label">បុគ្គលិកសរុប</div>
        </div>
        <div class="stat-card stat-green">
          <div class="stat-value">${stats.present}</div>
          <div class="stat-label">មានវត្តមាន</div>
        </div>
        <div class="stat-card stat-yellow">
          <div class="stat-value">${stats.late}</div>
          <div class="stat-label">យឺត</div>
        </div>
        <div class="stat-card stat-red">
          <div class="stat-value">${stats.absent}</div>
          <div class="stat-label">អវត្តមាន</div>
        </div>
      </div>
      
      <!-- ✅ Table -->
      <table>
        <thead>
          <tr>
            <th style="width: 40px;">ល.រ</th>
            <th style="width: 90px;">អត្តលេខ</th>
            <th>ឈ្មោះបុគ្គលិក</th>
            <th>ផ្នែក</th>
            <th>មុខតំណែង</th>
            <th style="width: 70px;">Check In</th>
            <th style="width: 70px;">Check Out</th>
            <th style="width: 60px;">យឺត</th>
            <th style="width: 50px;">OT</th>
            <th style="width: 80px;">ស្ថានភាព</th>
          </tr>
        </thead>
        <tbody>
          ${employees.map((e, idx) => {
            const a = DB.attendance.find(x => x.employee_id === e.id && x.work_date === date);
            const status = a?.status || 'absent';
            const statusLabel = status === 'present' ? 'មានវត្តមាន' : status === 'late' ? 'យឺត' : status === 'absent' ? 'អវត្តមាន' : status;
            const statusClass = status === 'present' ? 'badge-present' : status === 'late' ? 'badge-late' : 'badge-absent';
            
            return `
              <tr>
                <td>${String(idx + 1).padStart(2, '0')}</td>
                <td>${e.employee_id || e.code || ''}</td>
                <td class="name">${e.full_name || ''}</td>
                <td class="name">${getDeptName(e.department_id)}</td>
                <td class="name">${getPosName(e.position_id)}</td>
                <td>${a?.check_in || '-'}</td>
                <td>${a?.check_out || '-'}</td>
                <td>${a?.late_minutes || 0}</td>
                <td>${a?.overtime_minutes || 0}</td>
                <td><span class="badge ${statusClass}">${statusLabel}</span></td>
              </tr>
            `;
          }).join('')}
        </tbody>
      </table>
      
      <!-- ✅ Signatures -->
      <div class="footer">
        <div class="signature-box">
          <div>ហត្ថលេខាអ្នករៀបចំ</div>
          <div class="signature-line"></div>
        </div>
        <div class="signature-box">
          <div>ហត្ថលេខានាយក</div>
          <div class="signature-line"></div>
        </div>
      </div>
      
      <div class="footer-note">
        បង្កើតនៅ ថ្ងៃទី ${new Date().getDate()} ខែ ${new Date().getMonth()+1} ឆ្នាំ ${new Date().getFullYear()}
      </div>
      
      <!-- ✅ Buttons -->
      <div class="no-print">
        <button onclick="window.print()" class="btn-print">🖨️ បោះពុម្ព / Save as PDF</button>
        <button onclick="window.close()" class="btn-close">✖️ បិទ</button>
      </div>
    </body>
    </html>
  `;
  
  printWindow.document.write(html);
  printWindow.document.close();
  toast('🖨️ ចុច Print ដើម្បី Save as PDF');
}
function exportAttendancePDF() {
  const { jsPDF } = window.jspdf;
  const doc = new jsPDF('l');
  const date = document.getElementById('attDate').value;
  const rows = DB.employees.map(e => {
    const a = DB.attendance.find(x => x.employee_id === e.id && x.work_date === date);
    return [e.full_name, e.employee_id || '', a?.check_in || '-', a?.check_out || '-', a?.status || '-'];
  });
  
  doc.setFillColor(37, 99, 235);
  doc.rect(0, 0, 297, 20, 'F');
  doc.setTextColor(255,255,255);
  doc.setFontSize(16);
  doc.text(`ATTENDANCE - ${date}`, 148, 14, { align: 'center' });
  
  doc.autoTable({
    startY: 25,
    head: [['Employee', 'ID', 'Check In', 'Check Out', 'Status']],
    body: rows,
    theme: 'grid',
    headStyles: { fillColor: [37, 99, 235] }
  });
  doc.save(`Attendance_${date}.pdf`);
  toast('📕 PDF downloaded');
}

// =====================================================
// LEAVE
// =====================================================
function renderLeave() {
  document.getElementById('pageContent').innerHTML = `
    <div class="card">
      <div class="flex flex-wrap justify-between items-center gap-3 mb-4">
        <h3 class="font-bold">🏖️ ${t('leave')}</h3>
        <div class="flex gap-2 flex-wrap">
          <button onclick="exportLeaveReportExcel()" class="btn btn-secondary">${t('excelBtn')}</button>
          <button onclick="exportLeaveReportPDF2()" class="btn btn-secondary">${t('pdfBtn')}</button>
          <button onclick="manageLeaveTypes()" class="btn btn-secondary">${t('leaveManageTypes')}</button>
          <button onclick="openLeaveModal()" class="btn btn-primary">${t('leaveRequest')}</button>
        </div>
      </div>
      <table class="w-full text-sm">
        <thead class="bg-slate-50"><tr>
          <th class="text-left p-3">${t('empCode')}</th>
          <th class="text-left p-3">${t('employee')}</th>
          <th class="text-left p-3">${t('leaveType')}</th>
          <th class="text-left p-3">${t('leaveStart')}</th>
          <th class="text-left p-3">${t('leaveEnd')}</th>
          <th class="text-left p-3">${t('leaveDays')}</th>
          <th class="text-left p-3">${t('status')}</th>
          <th class="text-right p-3">${t('actions')}</th>
        </tr></thead>
        <tbody>
          ${DB.leaves.map(l => `
            <tr class="border-b table-row">
              <td class="p-3 font-mono text-xs">${escapeHtml(l.code)}</td>
              <td class="p-3">${escapeHtml(getEmpName(l.employee_id))}</td>
              <td class="p-3">${escapeHtml(getLeaveType(l.leave_type_id))}</td>
              <td class="p-3">${l.start_date}</td>
              <td class="p-3">${l.end_date}</td>
              <td class="p-3">${l.total_days}</td>
              <td class="p-3">${statusBadge(l.status)}</td>
              <td class="p-3 text-right">
                ${l.status === 'pending' ? `
                  <button onclick="approveLeave(${l.id})" class="text-green-600 hover:bg-green-50 px-2 py-1 rounded text-xs" title="${t('approve')}">✓</button>
                  <button onclick="rejectLeave(${l.id})" class="text-red-600 hover:bg-red-50 px-2 py-1 rounded text-xs" title="${t('reject')}">✗</button>
                ` : ''}
                <button onclick="deleteLeave(${l.id})" class="text-red-600 hover:bg-red-50 px-2 py-1 rounded text-xs" title="${t('delete')}">🗑️</button>
              </td>
            </tr>
          `).join('') || `<tr><td colspan="8" class="text-center p-8 text-slate-400">${t('empNoData')}</td></tr>`}
        </tbody>
      </table>
    </div>
  `;
}

function exportLeaveReportExcel() {
  if (!DB.leaves.length) { toast('❌ ' + t('empNoData'), 'error'); return; }
  const isKm = currentLang === 'km';
  const headerRow = isKm
    ? ['ល.រ', 'កូដ', 'ឈ្មោះបុគ្គលិក', 'ប្រភេទច្បាប់', 'ចាប់ផ្តើម', 'បញ្ចប់', 'ចំនួនថ្ងៃ', 'មូលហេតុ', 'ស្ថានភាព']
    : ['No.', 'Code', 'Employee', 'Leave Type', 'Start Date', 'End Date', 'Days', 'Reason', 'Status'];

  const dataRows = DB.leaves.map((l, idx) => {
    const statusLabel = l.status === 'pending' ? t('stPending') : l.status === 'approved' ? t('stApproved') : l.status === 'rejected' ? t('stRejected') : l.status;
    return [
      String(idx + 1).padStart(2, '0'),
      l.code || '',
      getEmpName(l.employee_id),
      getLeaveType(l.leave_type_id),
      l.start_date || '',
      l.end_date || '',
      l.total_days || 0,
      l.reason || '',
      statusLabel
    ];
  });

  const stats = {
    total: DB.leaves.length,
    pending: DB.leaves.filter(l => l.status === 'pending').length,
    approved: DB.leaves.filter(l => l.status === 'approved').length,
    rejected: DB.leaves.filter(l => l.status === 'rejected').length
  };

  const wsData = [
    [DB.settings.companyName || 'ក្រុមហ៊ុន សុកន ត្រេនស្ព័ត ឯ.ក'],
    [DB.settings.companyNameEn || 'SOKAN TRANSPORT PTE., LTD.'],
    [isKm ? 'របាយការណ៍សុំច្បាប់បុគ្គលិក' : 'Employee Leave Report'],
    [`${t('total')}: ${stats.total} | ${t('stPending')}: ${stats.pending} | ${t('stApproved')}: ${stats.approved} | ${t('stRejected')}: ${stats.rejected}`],
    [],
    headerRow,
    ...dataRows
  ];
  
  const ws = XLSX.utils.aoa_to_sheet(wsData);
  
  ws['!cols'] = [
    { wch: 6 }, { wch: 12 }, { wch: 25 }, { wch: 18 },
    { wch: 14 }, { wch: 14 }, { wch: 12 }, { wch: 30 }, { wch: 14 }
  ];
  
  ws['!merges'] = [
    { s: { r: 0, c: 0 }, e: { r: 0, c: 8 } },
    { s: { r: 1, c: 0 }, e: { r: 1, c: 8 } },
    { s: { r: 2, c: 0 }, e: { r: 2, c: 8 } },
    { s: { r: 3, c: 0 }, e: { r: 3, c: 8 } }
  ];
  
  ws['!rows'] = [
    { hpt: 25 }, { hpt: 22 }, { hpt: 22 }, { hpt: 20 }, { hpt: 5 },
    { hpt: 30 },
    ...dataRows.map(() => ({ hpt: 25 }))
  ];
  
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Leave Report');
  XLSX.writeFile(wb, `Leave_Report_${new Date().toISOString().split('T')[0]}.xlsx`);
  toast('📊 Excel Downloaded');
}

// =====================================================
// ✅ LEAVE REPORT - PDF (HTML Print)
// =====================================================
function exportLeaveReportPDF2() {
  if (!DB.leaves.length) {
    toast('❌ គ្មានទិន្នន័យ', 'error');
    return;
  }
  
  const printWindow = window.open('', '_blank');
  if (!printWindow) {
    toast('❌ Browser បិទ Popup', 'error');
    return;
  }
  
  // ✅ Stats
  const stats = {
    total: DB.leaves.length,
    pending: DB.leaves.filter(l => l.status === 'pending').length,
    approved: DB.leaves.filter(l => l.status === 'approved').length,
    rejected: DB.leaves.filter(l => l.status === 'rejected').length
  };
  
  const html = `
    <!DOCTYPE html>
    <html lang="km">
    <head>
      <meta charset="UTF-8">
      <title>Leave Report</title>
      <link href="https://fonts.googleapis.com/css2?family=Moul&family=Siemreap&display=swap" rel="stylesheet">
      <style>
        @page { size: A4 landscape; margin: 8mm; }
        * { box-sizing: border-box; }
        body {
          font-family: 'Siemreap', sans-serif;
          margin: 0; padding: 15px;
          color: #1e293b; font-size: 11px;
        }
        
        /* ✅ Header */
        .header {
          display: flex; justify-content: space-between;
          align-items: flex-start; margin-bottom: 12px;
          padding-bottom: 10px; border-bottom: 2px solid #1e40af;
          min-height: 90px;
        }
        .header-left {
          display: flex; flex-direction: column;
          align-items: center; text-align: center; width: 220px;
        }
        .logo-box {
          width: 65px; height: 65px;
          display: flex; align-items: center; justify-content: center;
          margin-bottom: 5px;
        }
        .logo-box img { width: 100%; height: 100%; object-fit: contain; }
        .company-info { text-align: center; width: 100%; }
        
        .company-name-kh {
          font-family: 'Moul', serif; font-size: 11px;
          color: #1e40af; margin: 0; line-height: 1.5; white-space: nowrap;
        }
        .company-name-en {
          font-family: 'Moul', serif; font-size: 9px;
          color: #1e40af; margin: 3px 0 0; white-space: nowrap;
        }
        .header-right {
          text-align: center; font-family: 'Moul', serif;
          font-size: 12px; line-height: 1.8;
          color: #1e40af; padding-top: 6px;
        }
        
        /* ✅ Title */
        .title {
          font-family: 'Moul', serif; font-size: 16px;
          margin: 12px 0 3px; text-align: center; color: #1e40af;
        }
        .subtitle {
          font-family: 'Moul', serif; font-size: 11px;
          margin: 0 0 15px; text-align: center; color: #1e40af;
        }
        
        /* ✅ Stats Grid */
        .stats-grid {
          display: grid;
          grid-template-columns: repeat(4, 1fr);
          gap: 10px;
          margin-bottom: 15px;
        }
        .stat-card {
          border-radius: 6px;
          padding: 10px;
          text-align: center;
          border: 1px solid;
        }
        .stat-blue { background: #eff6ff; border-color: #bfdbfe; }
        .stat-yellow { background: #fefce8; border-color: #fde68a; }
        .stat-green { background: #f0fdf4; border-color: #bbf7d0; }
        .stat-red { background: #fef2f2; border-color: #fecaca; }
        
        .stat-value {
          font-family: 'Moul', serif;
          font-size: 20px;
          font-weight: bold;
          line-height: 1.2;
        }
        .stat-blue .stat-value { color: #1e40af; }
        .stat-yellow .stat-value { color: #ca8a04; }
        .stat-green .stat-value { color: #16a34a; }
        .stat-red .stat-value { color: #dc2626; }
        
        .stat-label {
          font-family: 'Siemreap', sans-serif;
          font-size: 10px;
          color: #64748b;
          margin-top: 3px;
        }
        
        /* ✅ Table */
        table {
          width: 100%; border-collapse: collapse;
          font-family: 'Siemreap', sans-serif; font-size: 9px;
          table-layout: fixed; /* ✅ បង្ខំឱ្យតារាងគោរពតាមទំហំ */
        }
        th, td {
          border: 1px solid #333; padding: 5px 6px;
          text-align: center; vertical-align: middle;
          word-wrap: break-word; /* ✅ បង្ខំឱ្យអក្សរវែងៗធ្លាក់បន្ទាត់ */
          white-space: normal;   /* ✅ ធានាថាវាមិនទប់ទល់នឹងការធ្លាក់បន្ទាត់ */
        }
        th {
          background: #1e40af; color: white;
          font-family: 'Moul', serif; font-size: 9px; line-height: 1.4;
        }
        td.name { text-align: left; padding-left: 6px; }
        td.reason { text-align: left; padding-left: 6px; font-size: 9px; }
        
        /* ✅ Status Badge */
        .badge {
          display: inline-block;
          padding: 2px 8px;
          border-radius: 999px;
          font-size: 9px;
          font-weight: 600;
        }
        .badge-pending { background: #fef3c7; color: #92400e; }
        .badge-approved { background: #dcfce7; color: #166534; }
        .badge-rejected { background: #fee2e2; color: #991b1b; }
        
        /* ✅ Footer */
        .footer {
          margin-top: 25px;
          display: flex;
          justify-content: space-around;
          font-family: 'Siemreap', sans-serif;
          font-size: 11px;
        }
        .signature-box {
          text-align: center;
          width: 200px;
        }
        .signature-line {
          border-top: 1px solid #333;
          margin-top: 50px;
          padding-top: 5px;
        }
        
        .footer-note {
          text-align: center;
          margin-top: 20px;
          font-family: 'Siemreap', sans-serif;
          font-size: 9px;
          color: #94a3b8;
        }
        
        .no-print {
          text-align: center; margin-top: 25px;
          padding-top: 15px; border-top: 1px dashed #cbd5e1;
        }
        .btn-print {
          padding: 12px 30px; font-size: 14px; cursor: pointer;
          background: #1e40af; color: white; border: none;
          border-radius: 8px; font-family: 'Siemreap', sans-serif;
          margin: 0 5px;
        }
        .btn-close {
          padding: 12px 30px; font-size: 14px; cursor: pointer;
          background: #64748b; color: white; border: none;
          border-radius: 8px; font-family: 'Siemreap', sans-serif;
          margin: 0 5px;
        }
        @media print { .no-print { display: none; } body { padding: 0; } }
      </style>
    </head>
    <body>
      <div class="header">
        <div class="header-left">
          <div class="logo-box">
            ${DB.settings.companyLogo ? `<img src="${DB.settings.companyLogo}">` : ''}
          </div>
          <div class="company-info">
            <div class="company-name-kh">ក្រុមហ៊ុន សុកន ត្រេនស្ព័ត ឯ.ក</div>
            <div class="company-name-en">SOKAN TRANSPORT PTE., LTD.</div>
          </div>
        </div>
        <div class="header-right">
          <div>ព្រះរាជាណាចក្រកម្ពុជា</div>
          <div>ជាតិ សាសនា ព្រះមហាក្សត្រ</div>
        </div>
      </div>
      
      <div class="title">របាយការណ៍សុំច្បាប់បុគ្គលិក</div>
      <div class="subtitle">Leave Request Report</div>
      
      <div class="stats-grid">
        <div class="stat-card stat-blue">
          <div class="stat-value">${stats.total}</div>
          <div class="stat-label">សរុប</div>
        </div>
        <div class="stat-card stat-yellow">
          <div class="stat-value">${stats.pending}</div>
          <div class="stat-label">រង់ចាំ</div>
        </div>
        <div class="stat-card stat-green">
          <div class="stat-value">${stats.approved}</div>
          <div class="stat-label">អនុម័ត</div>
        </div>
        <div class="stat-card stat-red">
          <div class="stat-value">${stats.rejected}</div>
          <div class="stat-label">បដិសេធ</div>
        </div>
      </div>
      
      <table>
        <thead>
          <tr>
            <th style="width: 40px;">ល.រ</th>
            <th style="width: 80px;">កូដ</th>
            <th>ឈ្មោះបុគ្គលិក</th>
            <th>ប្រភេទច្បាប់</th>
            <th style="width: 90px;">ចាប់ផ្តើម</th>
            <th style="width: 90px;">បញ្ចប់</th>
            <th style="width: 60px;">ចំនួនថ្ងៃ</th>
            <th>មូលហេតុ</th>
            <th style="width: 90px;">ស្ថានភាព</th>
          </tr>
        </thead>
        <tbody>
          ${DB.leaves.map((l, idx) => {
            const statusLabel = l.status === 'pending' ? 'រង់ចាំ' : 
                                l.status === 'approved' ? 'អនុម័ត' : 
                                l.status === 'rejected' ? 'បដិសេធ' : l.status;
            const statusClass = l.status === 'pending' ? 'badge-pending' : 
                                l.status === 'approved' ? 'badge-approved' : 
                                'badge-rejected';
            return `
              <tr>
                <td>${String(idx + 1).padStart(2, '0')}</td>
                <td>${l.code || ''}</td>
                <td class="name">${getEmpName(l.employee_id)}</td>
                <td class="name">${getLeaveType(l.leave_type_id)}</td>
                <td>${l.start_date || ''}</td>
                <td>${l.end_date || ''}</td>
                <td>${l.total_days || 0}</td>
                <td class="reason">${l.reason || ''}</td>
                <td><span class="badge ${statusClass}">${statusLabel}</span></td>
              </tr>
            `;
          }).join('')}
        </tbody>
      </table>
      
      <div class="footer">
        <div class="signature-box">
          <div>ហត្ថលេខាអ្នករៀបចំ</div>
          <div class="signature-line"></div>
        </div>
        <div class="signature-box">
          <div>ហត្ថលេខានាយក</div>
          <div class="signature-line"></div>
        </div>
      </div>
      
      <div class="footer-note">
        បង្កើតនៅ ថ្ងៃទី ${new Date().getDate()} ខែ ${new Date().getMonth()+1} ឆ្នាំ ${new Date().getFullYear()}
      </div>
      
      <div class="no-print">
        <button onclick="window.print()" class="btn-print">🖨️ បោះពុម្ព / Save as PDF</button>
        <button onclick="window.close()" class="btn-close">✖️ បិទ</button>
      </div>
    </body>
    </html>
  `;
  
  printWindow.document.write(html);
  printWindow.document.close();
  toast('🖨️ ចុច Print ដើម្បី Save as PDF');
}

function deleteLeave(id) {
  if (!confirm(t('deleteConfirm'))) return;
  DB.leaves = DB.leaves.filter(l => l.id !== id);
  saveDB(); renderLeave(); toast('🗑️ ' + t('deletedMsg'));
}

function manageLeaveTypes() {
  document.getElementById('modalContainer').classList.add('modal-md');
  document.getElementById('modalContainer').classList.remove('modal-xl', 'modal-lg');
  document.getElementById('modalTitle').textContent = t('leaveManageTypes');
  document.getElementById('modalBody').innerHTML = `
    <div class="flex justify-between items-center mb-3">
      <h4 class="font-bold">${t('leaveType')}</h4>
      <button onclick="addLeaveType()" class="btn btn-primary btn-sm">+ ${t('add')}</button>
    </div>
    <div class="space-y-2 max-h-96 overflow-y-auto">
      ${DB.leaveTypes.map(lt => `
        <div class="flex items-center justify-between p-3 border rounded-lg">
          <div>
            <div class="font-medium">${escapeHtml(locName(lt))}</div>
            <div class="text-xs text-slate-500">${escapeHtml(lt.code)} · ${t('leaveMaxDays')}: ${lt.max_days} · ${lt.is_paid ? t('leavePaid') : t('leaveUnpaid')}</div>
          </div>
          <button onclick="deleteLeaveType(${lt.id})" class="text-red-600 hover:bg-red-50 px-2 py-1 rounded text-xs" title="${t('delete')}">🗑️</button>
        </div>
      `).join('')}
    </div>
    <div class="flex justify-end mt-6 pt-4 border-t">
      <button onclick="closeModal()" class="btn btn-secondary">${t('close')}</button>
    </div>
  `;
  openModal();
}

function addLeaveType() {
  const isKm = currentLang === 'km';
  const nameKm = prompt(isKm ? 'ឈ្មោះប្រភេទច្បាប់ (ខ្មែរ):' : 'Leave Type Name (Khmer):');
  if (!nameKm) return;
  const nameEn = prompt(isKm ? 'ឈ្មោះជាភាសាអង់គ្លេស:' : 'Leave Type Name (English):', nameKm) || nameKm;
  const code = prompt(t('code') + ' (e.g. SP):', nameEn.substring(0, 2).toUpperCase());
  if (!code) return;
  const maxDays = +prompt(t('leaveMaxDays') + ':', '12') || 12;
  const isPaid = confirm(t('leavePaid') + '? (OK = ' + t('yes') + ', Cancel = ' + t('no') + ')');

  DB.leaveTypes.push({
    id: DB.nextId.leaveType++,
    code: code.toUpperCase(),
    name: nameEn,
    name_km: nameKm,
    name_en: nameEn,
    max_days: maxDays,
    is_paid: isPaid
  });
  logAudit(currentUser.id, 'CREATE_LEAVE_TYPE', 'leave', null, 'Created ' + nameEn);
  saveDB();
  manageLeaveTypes();
  toast('✅ ' + t('addedMsg'));
}

function deleteLeaveType(id) {
  const lt = DB.leaveTypes.find(x => x.id === id);
  if (!lt) return;
  if (!confirm(`${t('delete')} "${locName(lt)}"?`)) return;
  DB.leaveTypes = DB.leaveTypes.filter(x => x.id !== id);
  logAudit(currentUser.id, 'DELETE_LEAVE_TYPE', 'leave', id, 'Deleted ' + lt.name);
  saveDB();
  manageLeaveTypes();
  toast('🗑️ ' + t('deletedMsg'));
}

function openLeaveModal() {
  document.getElementById('modalContainer').classList.add('modal-md');
  document.getElementById('modalContainer').classList.remove('modal-xl', 'modal-lg');
  document.getElementById('modalTitle').textContent = t('leaveRequest');
  document.getElementById('modalBody').innerHTML = `
    <div class="space-y-4">
      <div><label class="text-sm font-medium">${t('employee')}</label>
        <select id="l_emp" class="input">${DB.employees.map(e => `<option value="${e.id}">${escapeHtml(e.full_name)}</option>`).join('')}</select>
      </div>
      <div><label class="text-sm font-medium">${t('leaveType')}</label>
        <select id="l_type" class="input">${DB.leaveTypes.map(lt => `<option value="${lt.id}">${escapeHtml(locName(lt))}</option>`).join('')}</select>
      </div>
      <div class="grid grid-cols-2 gap-4">
        <div><label class="text-sm font-medium">${t('leaveStart')}</label><input id="l_start" type="date" class="input"></div>
        <div><label class="text-sm font-medium">${t('leaveEnd')}</label><input id="l_end" type="date" class="input"></div>
      </div>
      <div><label class="text-sm font-medium">${t('leaveReason')}</label><textarea id="l_reason" rows="3" class="input"></textarea></div>
      <div class="flex justify-end gap-2 pt-4 border-t">
        <button onclick="closeModal()" class="btn btn-secondary">${t('cancel')}</button>
        <button onclick="saveLeave()" class="btn btn-primary">${t('save')}</button>
      </div>
    </div>
  `;
  openModal();
}

function saveLeave() {
  const start = document.getElementById('l_start').value;
  const end = document.getElementById('l_end').value;
  const empId = +document.getElementById('l_emp').value;
  const typeId = +document.getElementById('l_type').value;

  if (!start || !end) return toast('❌ ' + t('fillRequired'), 'error');
  if (new Date(end) < new Date(start)) return toast(currentLang === 'km' ? '❌ កាលបរិច្ឆេទមិនត្រឹមត្រូវ' : '❌ Invalid date range', 'error');

  const leaveType = DB.leaveTypes.find(x => x.id === typeId);
  const days = Math.ceil((new Date(end) - new Date(start)) / (1000 * 60 * 60 * 24)) + 1;
  if (leaveType && days > leaveType.max_days) {
    return toast(`❌ ${locName(leaveType)}: max ${leaveType.max_days}`, 'error');
  }

  const newId = DB.nextId.leave++;
  const code = 'LV' + String(newId).padStart(4, '0');

  DB.leaves.push({
    id: newId, code, employee_id: empId, leave_type_id: typeId,
    start_date: start, end_date: end, total_days: days,
    reason: document.getElementById('l_reason').value,
    status: 'pending', created_at: new Date().toISOString()
  });

  logAudit(currentUser.id, 'CREATE_LEAVE', 'leave', newId, `Leave for ${getEmpName(empId)}`);
  saveDB(); closeModal(); renderLeave();
  toast(`✅ ${t('addedMsg')} (${code})`);
}

function approveLeave(id) {
  DB.leaves.find(l => l.id === id).status = 'approved';
  logAudit(currentUser.id, 'APPROVE_LEAVE', 'leave', id, null);
  saveDB(); renderLeave(); toast('✅ ' + t('stApproved'));
}

function rejectLeave(id) {
  const reason = prompt(t('leaveReason') + ':');
  if (!reason) return;
  DB.leaves.find(l => l.id === id).status = 'rejected';
  saveDB(); renderLeave(); toast('❌ ' + t('stRejected'));
}

// =====================================================
// PAYROLL
// =====================================================
const TAX_BRACKETS = [
  { min: 0, max: 1500000, rate: 0 },
  { min: 1500000, max: 2000000, rate: 0.05 },
  { min: 2000000, max: 8500000, rate: 0.10 },
  { min: 8500000, max: 12500000, rate: 0.15 },
  { min: 12500000, max: Infinity, rate: 0.20 }
];
const EXCHANGE_RATE = 4100;

function calcTax(khr) {
  let tax = 0;
  for (const b of TAX_BRACKETS) if (khr > b.min) tax += (Math.min(khr, b.max) - b.min) * b.rate;
  return tax;
}

function renderPayroll() {
  const now = new Date();
  document.getElementById('pageContent').innerHTML = `
    <div class="card mb-4">
      <div class="flex flex-wrap justify-between items-center gap-3">
        <h3 class="font-bold">💰 ${t('payroll')}</h3>
        <div class="flex gap-2 flex-wrap">
          <select id="payMonth" class="input" style="width:140px;">
            ${[...Array(12)].map((_, i) => `<option value="${i+1}" ${i+1===now.getMonth()+1?'selected':''}>${t('payMonth')} ${i+1}</option>`).join('')}
          </select>
          <select id="payYear" class="input" style="width:120px;">
            ${[2023,2024,2025,2026].map(y => `<option value="${y}" ${y===now.getFullYear()?'selected':''}>${y}</option>`).join('')}
          </select>
          <button onclick="showPage('assetIssues');setTimeout(()=>switchIssueTab('deductions'),60);" class="btn btn-danger">💸 ${currentLang === 'km' ? 'កាត់លុយបាត់/ខូច' : 'Property Deductions'}</button>
          <button onclick="generatePayroll()" class="btn btn-primary">${t('payCalculate')}</button>
          <button onclick="exportPayrollReportExcel()" class="btn btn-secondary">${t('excelBtn')}</button>
          <button onclick="exportPayrollReportPDF2()" class="btn btn-secondary">${t('pdfBtn')}</button>
          <button onclick="exportPayrollReportPDF()" class="btn btn-secondary">📕 Report PDF</button>
        </div>
      </div>
    </div>
    <div class="card overflow-x-auto">
      <table class="w-full text-xs">
        <thead class="bg-slate-50"><tr>
          <th class="p-2 text-left">#</th>
          <th class="p-2 text-left">${t('payID')}</th>
          <th class="p-2 text-left">${t('payName')}</th>
          <th class="p-2 text-left">${t('payGender')}</th>
          <th class="p-2 text-left">${t('payHireDate')}</th>
          <th class="p-2 text-left">${t('payPosition')}</th>
          <th class="p-2 text-right">${t('payBase')}</th>
          <th class="p-2 text-right">${t('payDeduction')}</th>
          <th class="p-2 text-right">${t('payGross')}</th>
          <th class="p-2 text-right">NSSF</th>
          <th class="p-2 text-right">Tax</th>
          <th class="p-2 text-right">${t('payTotalDeduct')}</th>
          <th class="p-2 text-right">${t('payNet')}</th>
          <th class="p-2 text-center">${t('payFingerprint')}</th>
        </tr></thead>
        <tbody id="payTableBody"></tbody>
      </table>
    </div>
  `;
  renderPayTable();
}

function exportPayrollReportExcel() {
  const m = +document.getElementById('payMonth').value;
  const y = +document.getElementById('payYear').value;
  const list = DB.payrolls.filter(p => p.period_month === m && p.period_year === y);
  if (!list.length) { toast('❌ ' + t('empNoData'), 'error'); return; }

  const isKm = currentLang === 'km';
  const headerRow = isKm ? [
    'ល.រ', 'អត្តលេខ', 'ឈ្មោះបុគ្គលិក', 'ថ្ងៃចូលបម្រើការងារ',
    'មុខតំណែង', 'ភេទ', 'ប្រាក់ខែគោល', 'ប្រាក់ខែសរុប',
    'ប្រាក់បន្ថែម', 'កាត់ប្រាក់ផ្សេងៗ',
    'NSSF', 'ពន្ធប្រាក់បៀវត្ស', 'ប្រាក់ខែសុទ្ធ', 'ស្នាមមេដៃ'
  ] : [
    'No.', 'Employee ID', 'Employee Name', 'Hire Date',
    'Position', 'Gender', 'Base Salary', 'Gross Salary',
    'Allowance', 'Other Deduction',
    'NSSF', 'Tax', 'Net Salary', 'Signature'
  ];

  const dataRows = list.map((p, idx) => {
    const e = DB.employees.find(x => x.id === p.employee_id);
    return [
      String(idx + 1).padStart(2, '0'),
      e?.employee_id || e?.code || '',
      e?.full_name || '',
      e?.hire_date || '',
      getPosName(e?.position_id) || '',
      getCatalogLabel(MASTER_CATALOGS.gender, e?.gender, '-'),
      parseFloat(p.base_salary || 0).toFixed(2),
      parseFloat(p.gross_salary || 0).toFixed(2),
      '0.00', '0.00',
      parseFloat(p.nssf_employee || 0).toFixed(2),
      parseFloat(p.tax_amount || 0).toFixed(2),
      parseFloat(p.net_salary || 0).toFixed(2),
      ''
    ];
  });

  const wsData = [
    [DB.settings.companyName || 'ក្រុមហ៊ុន សុកន ត្រេនស្ព័ត ឯ.ក'],
    [`${t('payroll')} - ${t('payMonth')} ${m} ${t('payYear')} ${y}`],
    [],
    headerRow,
    ...dataRows
  ];

  const ws = XLSX.utils.aoa_to_sheet(wsData);
  ws['!cols'] = [
    { wch: 6 }, { wch: 14 }, { wch: 25 }, { wch: 18 },
    { wch: 30 }, { wch: 10 }, { wch: 14 }, { wch: 16 },
    { wch: 16 }, { wch: 18 }, { wch: 12 }, { wch: 14 },
    { wch: 16 }, { wch: 20 }
  ];
  ws['!merges'] = [
    { s: { r: 0, c: 0 }, e: { r: 0, c: 13 } },
    { s: { r: 1, c: 0 }, e: { r: 1, c: 13 } }
  ];
  ws['!rows'] = [{ hpt: 25 }, { hpt: 22 }, { hpt: 5 }, { hpt: 30 }, ...dataRows.map(() => ({ hpt: 32 }))];

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, `Payroll ${m}-${y}`);
  XLSX.writeFile(wb, `Payroll_Report_${y}_${m}.xlsx`);
  toast('📊 ' + t('excelBtn'));
}

// =====================================================
// ✅ PAYROLL REPORT - PDF (HTML Print)
// =====================================================
function exportPayrollReportPDF2() {
  const m = +document.getElementById('payMonth').value;
  const y = +document.getElementById('payYear').value;
  const list = DB.payrolls.filter(p => p.period_month === m && p.period_year === y);
  
  if (!list.length) {
    toast('❌ គ្មានទិន្នន័យ', 'error');
    return;
  }
  
  const printWindow = window.open('', '_blank');
  if (!printWindow) {
    toast('❌ Browser បិទ Popup', 'error');
    return;
  }
  
  const html = `
    <!DOCTYPE html>
    <html lang="km">
    <head>
      <meta charset="UTF-8">
      <title>Payroll Report - ${m}/${y}</title>
      <link href="https://fonts.googleapis.com/css2?family=Moul&family=Siemreap&display=swap" rel="stylesheet">
      <style>
        @page { size: A4 landscape; margin: 8mm; }
        * { box-sizing: border-box; }
        body {
          font-family: 'Siemreap', sans-serif;
          margin: 0; padding: 15px;
          color: #1e293b; font-size: 11px;
        }
        .header {
          display: flex; justify-content: space-between;
          align-items: flex-start; margin-bottom: 15px;
          padding-bottom: 12px; border-bottom: 2px solid #1e40af;
          min-height: 100px;
        }
        .header-left {
          display: flex; flex-direction: column;
          align-items: center; text-align: center; width: 250px;
        }
        .logo-box {
          width: 70px; height: 70px;
          display: flex; align-items: center; justify-content: center;
          margin-bottom: 6px;
        }
        .logo-box img { width: 100%; height: 100%; object-fit: contain; }
        .company-info { text-align: center; width: 100%; }
        .company-name-kh {
          font-family: 'Moul', serif; font-size: 12px;
          color: #1e40af; margin: 0; line-height: 1.5; white-space: nowrap;
        }
        .company-name-en {
          font-family: 'Moul', serif; font-size: 10px;
          color: #1e40af; margin: 3px 0 0; white-space: nowrap;
        }
        .header-right {
          text-align: center; font-family: 'Moul', serif;
          font-size: 13px; line-height: 1.8;
          color: #1e40af; padding-top: 8px;
        }
        .title {
          font-family: 'Moul', serif; font-size: 16px;
          margin: 15px 0 5px; text-align: center; color: #1e40af;
        }
        .subtitle {
          font-family: 'Moul', serif; font-size: 12px;
          margin: 0 0 15px; text-align: center; color: #1e40af;
        }
        table {
          width: 100%; border-collapse: collapse;
          font-family: 'Siemreap', sans-serif; font-size: 11px;
        }
        th, td {
          border: 1px solid #333; padding: 5px 6px;
          text-align: center; vertical-align: middle;
        }
        th {
          background: #1e40af; color: white;
          font-family: 'Moul', serif; font-size: 10px; line-height: 1.4;
        }
        td.name { text-align: left; padding-left: 8px; }
        td.money { text-align: right; padding-right: 8px; }
        table th:last-child, table td:last-child {
          width: 130px; min-width: 130px;
        }
        table td:last-child { height: 50px; background: #fafafa; }
        .footer {
          margin-top: 15px; text-align: right;
          font-family: 'Siemreap', sans-serif; font-size: 11px;
        }
        .no-print {
          text-align: center; margin-top: 25px;
          padding-top: 15px; border-top: 1px dashed #cbd5e1;
        }
        .btn-print {
          padding: 12px 30px; font-size: 14px; cursor: pointer;
          background: #1e40af; color: white; border: none;
          border-radius: 8px; font-family: 'Siemreap', sans-serif;
          margin: 0 5px;
        }
        .btn-close {
          padding: 12px 30px; font-size: 14px; cursor: pointer;
          background: #64748b; color: white; border: none;
          border-radius: 8px; font-family: 'Siemreap', sans-serif;
          margin: 0 5px;
        }
        @media print { .no-print { display: none; } body { padding: 0; } }
      </style>
    </head>
    <body>
      <div class="header">
        <div class="header-left">
          <div class="logo-box">
            ${DB.settings.companyLogo ? `<img src="${DB.settings.companyLogo}">` : ''}
          </div>
          <div class="company-info">
            <div class="company-name-kh">ក្រុមហ៊ុន សុកន ត្រេនស្ព័ត ឯ.ក</div>
            <div class="company-name-en">SOKAN TRANSPORT PTE., LTD.</div>
          </div>
        </div>
        <div class="header-right">
          <div>ព្រះរាជាណាចក្រកម្ពុជា</div>
          <div>ជាតិ សាសនា ព្រះមហាក្សត្រ</div>
        </div>
      </div>
      <div class="title">បញ្ជីប្រាក់ខែ</div>
      <div class="subtitle">បញ្ជីប្រាក់ខែ ខែ ${m} ឆ្នាំ ${y}</div>
      <table>
        <thead>
          <tr>
            <th>ល.រ</th>
            <th>អត្តលេខ</th>
            <th>ឈ្មោះបុគ្គលិក</th>
            <th>ថ្ងៃចូលបម្រើការងារ</th>
            <th>មុខតំណែង</th>
            <th>ភេទ</th>
            <th>ប្រាក់ខែគោល</th>
            <th>ប្រាក់បានពីការបម្រើការងារ</th>
            <th>ប្រាក់បានការប្រើប្រាស់ទូទាត់</th>
            <th>កាត់ប្រាក់ផ្សេងៗ</th>
            <th>ប្រាក់ខែសរុប</th>
            <th>ចំណាយសរុប</th>
            <th>ប្រាក់ខែសុទ្ធ</th>
            <th>ស្នាមមេដៃ</th>
          </tr>
        </thead>
        <tbody>
          ${list.map((p, idx) => {
            const e = DB.employees.find(x => x.id === p.employee_id);
            return `
              <tr>
                <td>${String(idx + 1).padStart(2, '0')}</td>
                <td>${e?.employee_id || e?.code || ''}</td>
                <td class="name">${e?.full_name || ''}</td>
                <td>${e?.hire_date || ''}</td>
                <td class="name">${getPosName(e?.position_id) || ''}</td>
                <td>${e?.gender === 'M' ? 'ប្រុស' : 'ស្រី'}</td>
                <td class="money">$${parseFloat(p.base_salary || 0).toFixed(2)}</td>
                <td class="money">$${parseFloat(p.gross_salary || 0).toFixed(2)}</td>
                <td class="money">$0.00</td>
                <td class="money">$0.00</td>
                <td class="money">$${parseFloat(p.gross_salary || 0).toFixed(2)}</td>
                <td class="money">$0.00</td>
                <td class="money">$${parseFloat(p.net_salary || 0).toFixed(2)}</td>
                <td></td>
              </tr>
            `;
          }).join('')}
        </tbody>
      </table>
      <div class="footer">
        បានធ្វើនៅ ថ្ងៃទី ${new Date().getDate()} ខែ ${new Date().getMonth()+1} ឆ្នាំ ${new Date().getFullYear()}
      </div>
      <div class="no-print">
        <button onclick="window.print()" class="btn-print">🖨️ បោះពុម្ព / Save as PDF</button>
        <button onclick="window.close()" class="btn-close">✖️ បិទ</button>
      </div>
    </body>
    </html>
  `;
  
  printWindow.document.write(html);
  printWindow.document.close();
  toast('🖨️ ចុច Print ដើម្បី Save as PDF');
}
// ✅ Payroll Report (Print - គាំទ្រខ្មែរ 100%)
function exportPayrollReportPDF() {
  const m = +document.getElementById('payMonth').value;
  const y = +document.getElementById('payYear').value;
  const list = DB.payrolls.filter(p => p.period_month === m && p.period_year === y);
  
  if (!list.length) {
    toast('❌ គ្មានទិន្នន័យ', 'error');
    return;
  }
  
  // បង្កើត Window ថ្មី
  const printWindow = window.open('', '_blank');
  if (!printWindow) {
    toast('❌ Browser បិទ Popup', 'error');
    return;
  }
  
  // HTML Content
  const html = `
    <!DOCTYPE html>
    <html lang="km">
    <head>
      <meta charset="UTF-8">
      <title>Payroll Report - ${m}/${y}</title>
      <link href="https://fonts.googleapis.com/css2?family=Moul&family=Siemreap&display=swap" rel="stylesheet">
      <style>
        @page { size: A4 landscape; margin: 10mm; }
        
        body { 
          font-family: 'Siemreap', sans-serif; 
          margin: 0;
          padding: 20px;
        }
        
        /* ✅ Header Layout */
.header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  margin-bottom: 20px;
  padding-bottom: 15px;
  border-bottom: 2px solid #1e40af;
  min-height: 120px;
}

/* ខាងឆ្វេង */
.header-left {
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  width: 250px;
}

.logo-box {
  width: 80px;
  height: 80px;
  display: flex;
  align-items: center;
  justify-content: center;
  margin-bottom: 6px;
}

.logo-box img {
  width: 100%;
  height: 100%;
  object-fit: contain;
}

.company-info {
  text-align: center;
  width: 100%;
}

.company-name-kh {
  font-family: 'Moul', serif;
  font-size: 12px;
  color: #1e40af;
  margin: 0;
  line-height: 1.5;
  white-space: nowrap;
}

.company-name-en {
  font-family: 'Moul', serif;
  font-size: 10px;
  color: #1e40af;
  margin: 3px 0 0;
  white-space: nowrap;
}

/* ខាងស្តាំ */
.header-right {
  text-align: center;
  font-family: 'Moul', serif;
  font-size: 14px;
  line-height: 1.8;
  color: #1e40af;
  padding-top: 10px;
}
        
        .company-name-center {
  text-align: center;
  margin-top: 10px;
  padding-left: 80px;
  padding-right: 80px;
}

.company-name-kh {
  font-family: 'Moul', serif;
  font-size: 16px;
  color: #1e40af;
  margin: 0;
  line-height: 1.6;
}

.company-name-en {
  font-family: 'Moul', serif;
  font-size: 12px;
  color: #1e40af;
  margin: 5px 0 0;
}
        
        .title {
          font-family: 'Moul', serif;
          font-size: 18px;
          margin: 30px 0 10px;
          text-align: center;
        }
        
        .subtitle {
          font-family: 'Moul', serif;
          font-size: 14px;
          margin: 0 0 20px;
          text-align: center;
        }
        
        table {
          width: 100%;
          border-collapse: collapse;
          font-family: 'Siemreap', sans-serif;
          font-size: 12px;
        }
        
        th, td {
          border: 1px solid #333;
          padding: 4px 6px;
          text-align: center;
        }
        
        th {
          background: #e5e7eb;
          font-family: 'Moul', serif;
          font-size: 11px;
        }
        
        td.name {
          text-align: left;
        }
       /* ✅ Column ស្នាមមេដៃ - វែងជាងមុន */
table th:last-child,
table td:last-child {
  width: 150px;
  min-width: 150px;
  height: 65px;
  min-height: 65px;
}

table th:last-child {
  padding: 7px 4px;
  background: #e5e7eb;
}

table td:last-child {
  padding: 22px 4px;
  border: 1px solid #000;
  background: #fafafa;
}
        
        .footer {
          margin-top: 20px;
          text-align: right;
          font-family: 'Siemreap', sans-serif;
          font-size: 11px;
        }
        
        @media print {
          .no-print { display: none; }
        }
      </style>
    </head>
    <body>
      <div class="header">
  <!-- ខាងឆ្វេង: Logo + ឈ្មោះក្រុមហ៊ុន -->
  <div class="header-left">
    <div class="logo-box">
      ${DB.settings.companyLogo ? `<img src="${DB.settings.companyLogo}">` : ''}
    </div>
    <div class="company-info">
      <div class="company-name-kh">ក្រុមហ៊ុន សុកន ត្រេនស្ព័ត ឯ.ក</div>
      <div class="company-name-en">SOKAN TRANSPORT PTE., LTD.</div>
    </div>
  </div>
  
  <!-- ខាងស្តាំ: ព្រះរាជាណាចក្រ -->
  <div class="header-right">
    <div>ព្រះរាជាណាចក្រកម្ពុជា</div>
    <div>ជាតិ សាសនា ព្រះមហាក្សត្រ</div>
  </div>
</div>
      
      <div class="title">បញ្ជីប្រាក់ខែប្រចាំក្រុមហ៊ុន សុកន ត្រេនស្ព័ត សាខាដេប៉ូភ្នំពេញ</div>
      <div class="subtitle">សម្រាប់ខែ ខែ ${m} ឆ្នាំ ${y}</div>
      
      <table>
        <thead>
          <tr>
            <th>ល.រ</th>
            <th>អត្តលេខ</th>
            <th>ឈ្មោះបុគ្គលិក</th>
            <th>ថ្ងៃចូលបម្រើការងារ</th>
            <th>មុខតំណែង</th>
            <th>ភេទ</th>
            <th>ប្រាក់ខែគោល</th>
            <th>ប្រាក់បានពីការបម្រើការងារ</th>
            <th>ប្រាក់បានការប្រើប្រាស់ទូទាត់</th>
            <th>កាត់ប្រាក់ផ្សេងៗ</th>
            <th>ប្រាក់ខែសរុប</th>
            <th>ចំណាយសរុប</th>
            <th>ប្រាក់ខែសុទ្ធ</th>
            <th>ស្នាមមេដៃ</th>
          </tr>
        </thead>
        <tbody>
          ${list.map((p, idx) => {
            const e = DB.employees.find(x => x.id === p.employee_id);
            return `
              <tr>
                <td>${String(idx + 1).padStart(2, '0')}</td>
                <td>${e?.employee_id || e?.code || ''}</td>
                <td class="name">${e?.full_name || ''}</td>
                <td>${e?.hire_date || ''}</td>
                <td class="name">${getPosName(e?.position_id) || ''}</td>
                <td>${e?.gender === 'M' ? 'ប្រុស' : 'ស្រី'}</td>
                <td>$${parseFloat(p.base_salary || 0).toFixed(2)}</td>
                <td>$${parseFloat(p.gross_salary || 0).toFixed(2)}</td>
                <td>$0.00</td>
                <td>$0.00</td>
                <td>$${parseFloat(p.gross_salary || 0).toFixed(2)}</td>
                <td>$0.00</td>
                <td>$${parseFloat(p.net_salary || 0).toFixed(2)}</td>
                <td></td>
              </tr>
            `;
          }).join('')}
        </tbody>
      </table>
      
      <div class="footer">
        បានធ្វើនៅ ថ្ងៃទី ${new Date().getDate()} ខែ ${new Date().getMonth()+1} ឆ្នាំ ${new Date().getFullYear()}
      </div>
      
      <div class="no-print" style="text-align: center; margin-top: 20px;">
        <button onclick="window.print()" style="padding: 10px 20px; font-size: 14px; cursor: pointer;">
          🖨️ បោះពុម្ព / Save as PDF
        </button>
        <button onclick="window.close()" style="padding: 10px 20px; font-size: 14px; cursor: pointer; margin-left: 10px;">
          ✖️ បិទ
        </button>
      </div>
    </body>
    </html>
  `;
  
  printWindow.document.write(html);
  printWindow.document.close();
  
  toast('🖨️ ចុច Print ដើម្បី Save as PDF');
} 

function renderPayTable() {
  const m = +document.getElementById('payMonth').value;
  const y = +document.getElementById('payYear').value;
  const list = DB.payrolls.filter(p => p.period_month === m && p.period_year === y);
  document.getElementById('payTableBody').innerHTML = list.map((p, idx) => {
    const e = DB.employees.find(x => x.id === p.employee_id);
    const deduction = (p.unpaid_deduction || 0);
    const gross = p.gross_salary || p.base_salary || 0;
    const totalDeduction = p.total_deduction || (p.nssf_employee + p.tax_amount);
    return `<tr class="border-b table-row">
      <td class="p-2">${idx + 1}</td>
      <td class="p-2 font-mono text-xs">${escapeHtml(e?.employee_id || '')}</td>
      <td class="p-2">${escapeHtml(e?.full_name || '')}</td>
      <td class="p-2">${e?.gender === 'M' ? t('payMale') : t('payFemale')}</td>
      <td class="p-2 text-xs">${e?.hire_date || '-'}</td>
      <td class="p-2 text-xs">${escapeHtml(getPosName(e?.position_id))}</td>
      <td class="p-2 text-right">$${parseFloat(p.base_salary).toFixed(2)}</td>
      <td class="p-2 text-right text-red-600">-$${deduction.toFixed(2)}</td>
      <td class="p-2 text-right font-medium">$${parseFloat(gross).toFixed(2)}</td>
      <td class="p-2 text-right text-orange-600">-$${parseFloat(p.nssf_employee).toFixed(2)}</td>
      <td class="p-2 text-right text-red-600">-$${parseFloat(p.tax_amount).toFixed(2)}</td>
      <td class="p-2 text-right font-bold text-red-700">-$${parseFloat(totalDeduction).toFixed(2)}</td>
      <td class="p-2 text-right font-bold text-green-600">$${parseFloat(p.net_salary).toFixed(2)}</td>
      <td class="p-2 text-center">
  <button onclick="printPayslip(${p.id})" class="text-blue-600 hover:bg-blue-50 px-2 py-1 rounded text-xs" title="Print Payslip">🖨️</button>
</td>
    </tr>`;
  }).join('') || `<tr><td colspan="14" class="text-center p-8 text-slate-400">${t('payClickCalculate')}</td></tr>`;
}

function generatePayroll() {
  if (!confirm(currentLang === 'km' ? 'តើអ្នកចង់គណនាប្រាក់ខែសម្រាប់ខែនេះមែនទេ?' : 'Calculate payroll for this period?')) return;
  withLoading(currentLang === 'km' ? 'កំពុងគណនាប្រាក់ខែ...' : 'Calculating payroll...', () => {
    const m = +document.getElementById('payMonth').value;
    const y = +document.getElementById('payYear').value;
    DB.payrolls = DB.payrolls.filter(p => !(p.period_month === m && p.period_year === y));
    let count = 0;
    DB.employees.filter(e => ['active','on_leave','probation'].includes(e.status)).forEach(emp => {
      const base = emp.base_salary || 0;
      const nssfBase = Math.min(base * EXCHANGE_RATE, 300000 * EXCHANGE_RATE);
      const nssfEmp = (nssfBase * 0.04) / EXCHANGE_RATE;
      const familyReliefKHR = ((emp.tax_spouse ? 1 : 0) + (+emp.tax_children || 0)) * 150000;
      const taxableKHR = Math.max(0, (base - nssfEmp) * EXCHANGE_RATE - familyReliefKHR);
      const taxUSD = calcTax(taxableKHR) / EXCHANGE_RATE;
      const propDeduction = (DB.employeeDeductions || [])
        .filter(d => d.employee_id === emp.id && d.apply_to_payroll && d.status !== 'settled' && d.status !== 'cancelled')
        .reduce((sum, d) => sum + (Number(d.monthly_deduction) || 0), 0);
      const net = Math.max(0, base - nssfEmp - taxUSD - propDeduction);
      DB.payrolls.push({
        id: DB.nextId.pay++, employee_id: emp.id,
        period_month: m, period_year: y,
        base_salary: base, gross_salary: base,
        unpaid_deduction: Number(propDeduction.toFixed(2)),
        nssf_employee: nssfEmp, tax_amount: taxUSD,
        total_deduction: nssfEmp + taxUSD + propDeduction, net_salary: net,
        status: 'draft', created_at: new Date().toISOString()
      });
      count++;
    });
    saveDB(); renderPayTable();
    toast(`✅ ${count} ${t('employees_plural')}`);
  });
}
// =====================================================
// PRINT PAYSLIP (moved outside generatePayroll)
// =====================================================
// ✅ Print Payslip (HTML Print - គាំទ្រខ្មែរ 100%)
function printPayslip(payrollId) {
  const p = DB.payrolls.find(x => x.id === payrollId);
  if (!p) {
    toast('❌ រកមិនឃើញ', 'error');
    return;
  }
  
  const e = DB.employees.find(x => x.id === p.employee_id);
  if (!e) {
    toast('❌ រកមិនឃើញបុគ្គលិក', 'error');
    return;
  }
  
  // បង្កើត Window ថ្មី
  const printWindow = window.open('', '_blank');
  if (!printWindow) {
    toast('❌ Browser បិទ Popup', 'error');
    return;
  }
  
  // គណនា
  const baseSalary = parseFloat(p.base_salary || 0);
  const grossSalary = parseFloat(p.gross_salary || p.base_salary || 0);
  const nssfEmployee = parseFloat(p.nssf_employee || 0);
  const taxAmount = parseFloat(p.tax_amount || 0);
  const netSalary = parseFloat(p.net_salary || 0);
  const totalDeduction = nssfEmployee + taxAmount;
  
  // HTML Content
  const html = `
    <!DOCTYPE html>
    <html lang="km">
    <head>
      <meta charset="UTF-8">
      <title>Payslip - ${e.full_name}</title>
      <link href="https://fonts.googleapis.com/css2?family=Moul&family=Siemreap&display=swap" rel="stylesheet">
      <style>
        @page { size: A4 portrait; margin: 15mm; }
        
        * {
          box-sizing: border-box;
        }
        
        body { 
          font-family: 'Siemreap', sans-serif; 
          margin: 0;
          padding: 20px;
          color: #1e293b;
        }
        
        /* ✅ Header Layout */
        .header {
          display: flex;
          justify-content: space-between;
          align-items: flex-start;
          margin-bottom: 20px;
          padding-bottom: 15px;
          border-bottom: 2px solid #1e40af;
          min-height: 120px;
        }
        
        /* ខាងឆ្វេង */
        .header-left {
          display: flex;
          flex-direction: column;
          align-items: center;
          text-align: center;
          width: 250px;
        }
        
        .logo-box {
          width: 80px;
          height: 80px;
          display: flex;
          align-items: center;
          justify-content: center;
          margin-bottom: 6px;
        }
        
        .logo-box img {
          width: 100%;
          height: 100%;
          object-fit: contain;
        }
        
        .company-info {
          text-align: center;
          width: 100%;
        }
        
        .company-name-kh {
          font-family: 'Moul', serif;
          font-size: 12px;
          color: #1e40af;
          margin: 0;
          line-height: 1.5;
          white-space: nowrap;
        }
        
        .company-name-en {
          font-family: 'Moul', serif;
          font-size: 10px;
          color: #1e40af;
          margin: 3px 0 0;
          white-space: nowrap;
        }
        
        /* ខាងស្តាំ */
        .header-right {
          text-align: center;
          font-family: 'Moul', serif;
          font-size: 14px;
          line-height: 1.8;
          color: #1e40af;
          padding-top: 10px;
        }
        
        /* Title */
        .title {
          font-family: 'Moul', serif;
          font-size: 20px;
          margin: 20px 0 5px;
          text-align: center;
          color: #1e40af;
        }
        
        .subtitle {
          font-family: 'Moul', serif;
          font-size: 14px;
          margin: 0 0 25px;
          text-align: center;
          color: #1e40af;
        }
        
        /* Employee Info Box */
        .info-box {
          background: #f8fafc;
          border: 1px solid #cbd5e1;
          border-radius: 8px;
          padding: 15px;
          margin-bottom: 20px;
          font-family: 'Siemreap', sans-serif;
          font-size: 12px;
        }
        
        .info-box h3 {
          font-family: 'Moul', serif;
          font-size: 13px;
          color: #1e40af;
          margin: 0 0 10px;
          padding-bottom: 8px;
          border-bottom: 1px solid #cbd5e1;
        }
        
        .info-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px 40px;
}
        
        .info-row {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 4px 0;
}

.info-row .info-label {
  min-width: 80px;
}

.info-row .info-value {
  flex: 1;
  text-align: left;
}
        
        .info-label {
          color: #64748b;
          font-weight: 500;
        }
        
        .info-value {
          color: #1e293b;
          font-weight: 600;
        }
        
        /* Table */
        table {
          width: 100%;
          border-collapse: collapse;
          font-family: 'Siemreap', sans-serif;
          font-size: 12px;
          margin-bottom: 20px;
        }
        
        th, td {
          border: 1px solid #333;
          padding: 8px 12px;
        }
        
        th {
          background: #1e40af;
          color: white;
          font-family: 'Moul', serif;
          font-size: 12px;
          text-align: center;
        }
        
        td {
          text-align: right;
        }
        
        td:first-child {
          text-align: left;
        }
        
        .row-total {
          background: #f1f5f9;
          font-weight: bold;
        }
        
        .row-net {
          background: #dcfce7;
          font-weight: bold;
          font-size: 13px;
        }
        
        .row-net td {
          color: #166534;
          padding: 12px;
        }
        
        .text-red {
          color: #dc2626;
        }
        
        .text-green {
          color: #16a34a;
        }
        
        /* Signature */
        .signature {
          display: flex;
          justify-content: space-around;
          margin-top: 40px;
          font-family: 'Siemreap', sans-serif;
          font-size: 12px;
        }
        
        .signature-box {
          text-align: center;
          width: 200px;
        }
        
        .signature-line {
          border-top: 1px solid #333;
          margin-top: 60px;
          padding-top: 5px;
        }
        
        /* Footer */
        .footer {
          margin-top: 30px;
          text-align: center;
          font-family: 'Siemreap', sans-serif;
          font-size: 10px;
          color: #94a3b8;
        }
        
        /* Buttons */
        .no-print {
          text-align: center;
          margin-top: 30px;
          padding-top: 20px;
          border-top: 1px dashed #cbd5e1;
        }
        
        .btn-print {
          padding: 12px 30px;
          font-size: 14px;
          cursor: pointer;
          background: #1e40af;
          color: white;
          border: none;
          border-radius: 8px;
          font-family: 'Siemreap', sans-serif;
          margin: 0 5px;
        }
        
        .btn-close {
          padding: 12px 30px;
          font-size: 14px;
          cursor: pointer;
          background: #64748b;
          color: white;
          border: none;
          border-radius: 8px;
          font-family: 'Siemreap', sans-serif;
          margin: 0 5px;
        }
        
        @media print {
          .no-print { display: none; }
          body { padding: 0; }
        }
      </style>
    </head>
    <body>
      <!-- ✅ Header -->
      <div class="header">
        <div class="header-left">
          <div class="logo-box">
            ${DB.settings.companyLogo ? `<img src="${DB.settings.companyLogo}">` : ''}
          </div>
          <div class="company-info">
            <div class="company-name-kh">ក្រុមហ៊ុន សុកន ត្រេនស្ព័ត ឯ.ក</div>
            <div class="company-name-en">SOKAN TRANSPORT PTE., LTD.</div>
          </div>
        </div>
        
        <div class="header-right">
          <div>ព្រះរាជាណាចក្រកម្ពុជា</div>
          <div>ជាតិ សាសនា ព្រះមហាក្សត្រ</div>
        </div>
      </div>
      
      <!-- ✅ Title -->
      <div class="title">ប័ណ្ណប្រាក់ខែ</div>
      <div class="subtitle">សម្រាប់ខែ ${p.period_month} ឆ្នាំ ${p.period_year}</div>
      
      <!-- ✅ Employee Info -->
      <div class="info-box">
        <h3>📋 ព័ត៌មានបុគ្គលិក</h3>
        <div class="info-grid">
          <div class="info-row">
            <span class="info-label">ឈ្មោះ:</span>
            <span class="info-value">${e.full_name}</span>
          </div>
          <div class="info-row">
            <span class="info-label">អត្តលេខ:</span>
            <span class="info-value">${e.employee_id || e.code}</span>
          </div>
          <div class="info-row">
            <span class="info-label">មុខតំណែង:</span>
            <span class="info-value">${getPosName(e.position_id)}</span>
          </div>
          <div class="info-row">
            <span class="info-label">ផ្នែក:</span>
            <span class="info-value">${getDeptName(e.department_id)}</span>
          </div>
          <div class="info-row">
            <span class="info-label">ថ្ងៃចូល:</span>
            <span class="info-value">${e.hire_date || '-'}</span>
          </div>
          <div class="info-row">
            <span class="info-label">ភេទ:</span>
            <span class="info-value">${e.gender === 'M' ? 'ប្រុស' : 'ស្រី'}</span>
          </div>
        </div>
      </div>
      
      <!-- ✅ Salary Table -->
      <table>
        <thead>
          <tr>
            <th style="text-align: left;">ពិពណ៌នា</th>
            <th style="text-align: right;">ចំនួន ($)</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>ប្រាក់ខែគោល</td>
            <td>$${baseSalary.toFixed(2)}</td>
          </tr>
          <tr>
            <td>ប្រាក់ខែសរុប</td>
            <td>$${grossSalary.toFixed(2)}</td>
          </tr>
          <tr>
            <td class="text-red">NSSF (បុគ្គលិក 4%)</td>
            <td class="text-red">-$${nssfEmployee.toFixed(2)}</td>
          </tr>
          <tr>
            <td class="text-red">ពន្ធលើប្រាក់ខែ</td>
            <td class="text-red">-$${taxAmount.toFixed(2)}</td>
          </tr>
          <tr class="row-total">
            <td>ចំណាយសរុប</td>
            <td class="text-red">-$${totalDeduction.toFixed(2)}</td>
          </tr>
          <tr class="row-net">
            <td>ប្រាក់ខែសុទ្ធ</td>
            <td>$${netSalary.toFixed(2)}</td>
          </tr>
        </tbody>
      </table>
      
      <!-- ✅ Signature -->
      <div class="signature">
        <div class="signature-box">
          <div>ហត្ថលេខាបុគ្គលិក</div>
          <div class="signature-line"></div>
        </div>
        <div class="signature-box">
          <div>ហត្ថលេខានាយក</div>
          <div class="signature-line"></div>
        </div>
      </div>
      
      <!-- ✅ Footer -->
      <div class="footer">
        បង្កើតនៅ ថ្ងៃទី ${new Date().getDate()} ខែ ${new Date().getMonth()+1} ឆ្នាំ ${new Date().getFullYear()}
      </div>
      
      <!-- ✅ Buttons -->
      <div class="no-print">
        <button onclick="window.print()" class="btn-print">🖨️ បោះពុម្ព / Save as PDF</button>
        <button onclick="window.close()" class="btn-close">✖️ បិទ</button>
      </div>
    </body>
    </html>
  `;
  
  printWindow.document.write(html);
  printWindow.document.close();
  
  toast('🖨️ ចុច Print ដើម្បី Save as PDF');
}

function exportPayrollPDF() {
  const { jsPDF } = window.jspdf;
  const doc = new jsPDF('l');
  const m = +document.getElementById('payMonth').value;
  const y = +document.getElementById('payYear').value;
  const list = DB.payrolls.filter(p => p.period_month === m && p.period_year === y);
  if (!list.length) return toast('❌ គ្មានទិន្នន័យ', 'error');
  
  doc.setFillColor(37, 99, 235);
  doc.rect(0, 0, 297, 20, 'F');
  doc.setTextColor(255,255,255);
  doc.setFontSize(16);
  doc.text(`PAYROLL - ${m}/${y}`, 148, 14, { align: 'center' });
  
  const rows = list.map((p, idx) => {
    const e = DB.employees.find(x => x.id === p.employee_id);
    return [idx+1, e?.employee_id || '', e?.full_name || '', `$${p.base_salary.toFixed(2)}`, `-$${p.nssf_employee.toFixed(2)}`, `-$${p.tax_amount.toFixed(2)}`, `$${p.net_salary.toFixed(2)}`];
  });
  
  doc.autoTable({
    startY: 25,
    head: [['#', 'ID', 'Name', 'Base', 'NSSF', 'Tax', 'Net']],
    body: rows,
    theme: 'grid',
    headStyles: { fillColor: [37, 99, 235] }
  });
  doc.save(`Payroll_${y}_${m}.pdf`);
  toast('📕 PDF downloaded');
}
function renderDocuments() {
  const docsByCategory = {};
  DOC_CATEGORIES.forEach(cat => {
    docsByCategory[cat.code] = DB.documents.filter(d => getDocCategory(d.category).code === cat.code);
  });

  const stats = {
    total: DB.documents.length,
    categories: DOC_CATEGORIES.length,
    recent: DB.documents.filter(d => {
      const uploaded = new Date(d.created_at);
      const dayAgo = new Date();
      dayAgo.setDate(dayAgo.getDate() - 7);
      return uploaded > dayAgo;
    }).length
  };

  const docWord = currentLang === 'km' ? 'ឯកសារ' : 'files';
  const totalDocsLabel = currentLang === 'km' ? 'ឯកសារសរុប' : 'Total Documents';
  const catCountLabel = currentLang === 'km' ? 'ប្រភេទ' : 'Categories';
  const recentLabel = currentLang === 'km' ? 'ថ្មីៗ (7 ថ្ងៃ)' : 'Recent (7 days)';
  const dropHint = currentLang === 'km' ? 'ចុច ឬ អូសឯកសារទម្លាក់ទីនេះ' : 'Click or drag & drop files here';

  document.getElementById('pageContent').innerHTML = `
    <div class="card">
      <div class="flex flex-wrap justify-between items-center gap-3 mb-4 pb-4 border-b">
        <div>
          <h3 class="font-bold text-lg">📁 ${t('docTitle')}</h3>
          <p class="text-xs text-slate-500 mt-1">${t('pageDocumentsSub')}</p>
        </div>
        <div class="flex gap-2 flex-wrap">
          <button onclick="exportDocumentsExcel()" class="btn btn-secondary">${t('excelBtn')}</button>
          <button onclick="exportDocumentsPDF2()" class="btn btn-secondary">${t('pdfBtn')}</button>
        </div>
      </div>

      <div class="grid grid-cols-3 gap-3 mb-6">
        <div class="text-center p-3 bg-blue-50 rounded-lg">
          <div class="text-2xl font-bold text-blue-600">${stats.total}</div>
          <div class="text-xs text-slate-500">${totalDocsLabel}</div>
        </div>
        <div class="text-center p-3 bg-purple-50 rounded-lg">
          <div class="text-2xl font-bold text-purple-600">${stats.categories}</div>
          <div class="text-xs text-slate-500">${catCountLabel}</div>
        </div>
        <div class="text-center p-3 bg-green-50 rounded-lg">
          <div class="text-2xl font-bold text-green-600">${stats.recent}</div>
          <div class="text-xs text-slate-500">${recentLabel}</div>
        </div>
      </div>

      <div class="space-y-6">
        ${DOC_CATEGORIES.map(cat => {
          const docs = docsByCategory[cat.code] || [];
          const catColor = cat.color || '#64748b';
          const catIcon = cat.icon || '📄';
          return `
            <div class="border rounded-xl p-4" style="border-left: 4px solid ${catColor};">
              <div class="flex flex-wrap justify-between items-center gap-2 mb-3">
                <div class="flex items-center gap-3">
                  <div class="w-10 h-10 rounded-lg flex items-center justify-center text-xl" style="background: ${catColor}20; color: ${catColor};">
                    ${catIcon}
                  </div>
                  <div>
                    <h4 class="font-bold text-sm">${escapeHtml(locName(cat))}</h4>
                    <div class="text-xs text-slate-500">${docs.length} ${docWord}</div>
                  </div>
                </div>

                <label class="btn btn-primary btn-sm cursor-pointer">
                  📤 ${t('upload')}
                  <input type="file" multiple class="hidden"
                    accept=".pdf,.doc,.docx,.jpg,.jpeg,.png,.xlsx,.xls"
                    onchange="uploadDocumentByCategory(this, '${cat.code}')">
                </label>
              </div>

              <div class="file-drop mb-3"
                ondragover="event.preventDefault(); this.classList.add('dragover')"
                ondragleave="this.classList.remove('dragover')"
                ondrop="handleDocDropByCategory(event, '${cat.code}')"
                onclick="this.querySelector('input').click()">
                <input type="file" multiple class="hidden"
                  accept=".pdf,.doc,.docx,.jpg,.jpeg,.png,.xlsx,.xls"
                  onchange="uploadDocumentByCategory(this, '${cat.code}')">
                <div class="text-3xl mb-1">${catIcon}</div>
                <p class="text-xs text-slate-500">${dropHint}</p>
              </div>

              ${docs.length ? `
                <div class="grid grid-cols-1 md:grid-cols-2 gap-2">
                  ${docs.map(d => {
                    const fileIcon = d.isPDF ? '📕' : d.isImage ? '🖼️' :
                                     (d.file_name || '').match(/\.(xlsx|xls)$/i) ? '📊' :
                                     (d.file_name || '').match(/\.(doc|docx)$/i) ? '📘' : '📄';
                    const empObj = d.employee_id ? DB.employees.find(e => e.id === d.employee_id) : null;
                    return `
                      <div class="flex items-center gap-3 p-2 border rounded-lg hover:bg-slate-50 transition">
                        <div class="text-2xl">${fileIcon}</div>
                        <div class="flex-1 min-w-0">
                          <div class="font-medium text-xs truncate" title="${escapeHtml(d.title || d.file_name)}">
                            ${escapeHtml(d.title || d.file_name || 'Untitled')}
                          </div>
                          <div class="text-xs text-slate-500 mt-0.5">${escapeHtml(d.size || '')}${empObj ? ' · 👤 ' + escapeHtml(empObj.full_name) : ''}</div>
                        </div>
                        <div class="flex gap-1">
                          <button onclick="previewDocument(${d.id})"
                            class="text-blue-600 hover:bg-blue-50 px-2 py-1 rounded text-xs"
                            title="${escapeHtml(t('preview'))}">👁️</button>
                          <button onclick="downloadDocument(${d.id})"
                            class="text-green-600 hover:bg-green-50 px-2 py-1 rounded text-xs"
                            title="${escapeHtml(t('download'))}">⬇️</button>
                          <button onclick="deleteDocument(${d.id})"
                            class="text-red-600 hover:bg-red-50 px-2 py-1 rounded text-xs"
                            title="${escapeHtml(t('delete'))}">🗑️</button>
                        </div>
                      </div>
                    `;
                  }).join('')}
                </div>
              ` : `
                <div class="text-center py-4 text-slate-400 text-xs">
                  ${t('docNoDocs')}
                </div>
              `}
            </div>
          `;
        }).join('')}
      </div>
    </div>
  `;
}

function uploadDocumentByCategory(input, category) {
  const files = Array.from(input.files);
  if (!files.length) return;

  let uploaded = 0;
  let errors = 0;

  showLoading(t('loadingText'));

  files.forEach(file => {
    if (file.size > 10 * 1024 * 1024) {
      toast(`❌ ${file.name} > 10MB`, 'error');
      errors++;
      return;
    }

    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        DB.documents.push({
          id: DB.nextId.doc++,
          code: 'DOC' + String(DB.nextId.doc).padStart(3, '0'),
          title: file.name.replace(/\.[^.]+$/, ''),
          file_name: file.name,
          type: file.type || 'file',
          category: getDocCategory(category).code,
          size: (file.size / 1024).toFixed(1) + ' KB',
          isPDF: file.type === 'application/pdf',
          isImage: file.type.startsWith('image/'),
          isWord: file.type.includes('word') || /\.(doc|docx)$/i.test(file.name),
          isExcel: /\.(xlsx|xls)$/i.test(file.name),
          data: e.target.result,
          created_at: new Date().toISOString()
        });

        uploaded++;
        if (uploaded + errors === files.length) {
          hideLoading();
          saveDB();
          renderDocuments();
          toast(`✅ ${t('upload')}: ${uploaded}`);
        }
      } catch (err) {
        console.error(err);
        errors++;
        if (uploaded + errors === files.length) {
          hideLoading();
          toast(`⚠️ ${uploaded} / Error ${errors}`, 'warning');
        }
      }
    };
    reader.readAsDataURL(file);
  });

  input.value = '';
}

function handleDocDropByCategory(event, category) {
  event.preventDefault();
  event.currentTarget.classList.remove('dragover');

  const files = event.dataTransfer.files;
  if (!files.length) return;

  const dt = new DataTransfer();
  Array.from(files).forEach(f => dt.items.add(f));

  const input = document.createElement('input');
  input.type = 'file';
  input.files = dt.files;
  uploadDocumentByCategory(input, category);
}

function downloadDocument(id) {
  const d = DB.documents.find(x => x.id === id);
  if (!d) {
    toast('❌ ' + t('empNoData'), 'error');
    return;
  }

  const a = document.createElement('a');
  a.href = d.data;
  a.download = d.file_name || d.title || 'document';
  a.click();
  toast('📥 ' + t('download'));
}

function previewDocument(id) {
  const d = DB.documents.find(x => x.id === id);
  if (!d) {
    toast('❌ ' + t('empNoData'), 'error');
    return;
  }

  const w = window.open('', '_blank');
  if (!w) {
    toast('❌ Popup blocked', 'error');
    return;
  }

  const fileUrl = d.data || '';
  if (!fileUrl) {
    w.close();
    toast('❌ ' + t('empNoData'), 'error');
    return;
  }

  if (d.isPDF) {
    w.document.write(`
      <html>
        <head>
          <title>${escapeHtml(d.title || 'PDF')}</title>
          <style>body { margin: 0; background: #1e293b; }</style>
        </head>
        <body>
          <iframe src="${fileUrl}" style="width:100%;height:100vh;border:none;"></iframe>
        </body>
      </html>
    `);
  } else if (d.isImage) {
    w.document.write(`
      <html>
        <head>
          <title>${escapeHtml(d.title || 'Image')}</title>
          <style>
            body { margin: 0; background: #1e293b; display: flex; align-items: center; justify-content: center; height: 100vh; }
          </style>
        </head>
        <body>
          <img src="${fileUrl}" style="max-width:100%;max-height:100vh;object-fit:contain;">
        </body>
      </html>
    `);
  } else {
    w.close();
    downloadDocument(id);
  }
}

function deleteDocument(id) {
  const d = DB.documents.find(x => x.id === id);
  if (!d) return;

  if (!confirm(`${t('delete')} "${d.title || d.file_name}"?`)) return;

  DB.documents = DB.documents.filter(x => x.id !== id);
  logAudit(currentUser.id, 'DELETE_DOCUMENT', 'document', id, `Deleted ${d.title}`);
  saveDB();
  renderDocuments();
  toast('🗑️ ' + t('deletedMsg'));
}

function exportDocumentsExcel() {
  if (!DB.documents.length) {
    toast('❌ ' + t('empNoData'), 'error');
    return;
  }

  const headerRow = currentLang === 'km'
    ? ['ល.រ', 'កូដ', 'ឈ្មោះឯកសារ', 'ប្រភេទ', 'ទំហំ', 'កាលបរិច្ឆេទ']
    : ['No.', 'Code', 'Document Name', 'Category', 'Size', 'Date'];

  const dataRows = DB.documents.map((d, idx) => {
    const cat = getDocCategory(d.category);
    return [
      String(idx + 1).padStart(2, '0'),
      d.code || '',
      d.title || d.file_name || '',
      locName(cat),
      d.size || '',
      d.created_at ? new Date(d.created_at).toLocaleDateString('en-GB') : ''
    ];
  });

  const wsData = [
    [DB.settings.companyName || 'ក្រុមហ៊ុន សុកន ត្រេនស្ព័ត ឯ.ក'],
    [DB.settings.companyNameEn || 'SOKAN TRANSPORT PTE., LTD.'],
    [t('docTitle')],
    [],
    headerRow,
    ...dataRows
  ];

  const ws = XLSX.utils.aoa_to_sheet(wsData);
  ws['!cols'] = [{ wch: 6 }, { wch: 12 }, { wch: 35 }, { wch: 28 }, { wch: 12 }, { wch: 15 }];
  ws['!merges'] = [
    { s: { r: 0, c: 0 }, e: { r: 0, c: 5 } },
    { s: { r: 1, c: 0 }, e: { r: 1, c: 5 } },
    { s: { r: 2, c: 0 }, e: { r: 2, c: 5 } }
  ];

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Documents');
  XLSX.writeFile(wb, `Documents_Report_${new Date().toISOString().split('T')[0]}.xlsx`);
  toast('📊 Excel Downloaded');
}

function exportDocumentsPDF2() {
  if (!DB.documents.length) {
    toast('❌ ' + t('empNoData'), 'error');
    return;
  }

  const printWindow = window.open('', '_blank');
  if (!printWindow) {
    toast('❌ Popup blocked', 'error');
    return;
  }

  const docsByCategory = {};
  DOC_CATEGORIES.forEach(cat => {
    docsByCategory[cat.code] = DB.documents.filter(d => getDocCategory(d.category).code === cat.code);
  });
  
  const html = `
    <!DOCTYPE html>
    <html lang="km">
    <head>
      <meta charset="UTF-8">
      <title>Documents Report</title>
      <link href="https://fonts.googleapis.com/css2?family=Moul&family=Siemreap&display=swap" rel="stylesheet">
      <style>
        @page { size: A4 portrait; margin: 10mm; }
        * { box-sizing: border-box; }
        body {
          font-family: 'Siemreap', sans-serif;
          margin: 0; padding: 15px;
          color: #1e293b; font-size: 11px;
        }
        
        .header {
          display: flex; justify-content: space-between;
          align-items: flex-start; margin-bottom: 12px;
          padding-bottom: 10px; border-bottom: 2px solid #1e40af;
          min-height: 90px;
        }
        .header-left {
          display: flex; flex-direction: column;
          align-items: center; text-align: center; width: 220px;
        }
        .logo-box {
          width: 65px; height: 65px;
          display: flex; align-items: center; justify-content: center;
          margin-bottom: 5px;
        }
        .logo-box img { width: 100%; height: 100%; object-fit: contain; }
        .company-info { text-align: center; width: 100%; }
        
        .company-name-kh {
          font-family: 'Moul', serif; font-size: 11px;
          color: #1e40af; margin: 0; line-height: 1.5; white-space: nowrap;
        }
        .company-name-en {
          font-family: 'Moul', serif; font-size: 9px;
          color: #1e40af; margin: 3px 0 0; white-space: nowrap;
        }
        .header-right {
          text-align: center; font-family: 'Moul', serif;
          font-size: 12px; line-height: 1.8;
          color: #1e40af; padding-top: 6px;
        }
        
        .title {
          font-family: 'Moul', serif; font-size: 16px;
          margin: 12px 0 3px; text-align: center; color: #1e40af;
        }
        .subtitle {
          font-family: 'Moul', serif; font-size: 11px;
          margin: 0 0 15px; text-align: center; color: #1e40af;
        }
        
        .section {
          margin-bottom: 18px;
        }
        .section-title {
          font-family: 'Moul', serif;
          font-size: 12px;
          color: white;
          margin: 0 0 10px;
          padding: 6px 12px;
          background: #1e40af;
          border-radius: 4px;
        }
        
        table {
          width: 100%; border-collapse: collapse;
          font-family: 'Siemreap', sans-serif; font-size: 10px;
        }
        th, td {
          border: 1px solid #333; padding: 5px 8px;
          text-align: center;
        }
        th {
          background: #f1f5f9; color: #1e293b;
          font-family: 'Moul', serif; font-size: 10px;
        }
        td.name { text-align: left; }
        
        .footer {
          margin-top: 25px;
          display: flex;
          justify-content: space-around;
          font-family: 'Siemreap', sans-serif;
          font-size: 11px;
        }
        .signature-box {
          text-align: center;
          width: 200px;
        }
        .signature-line {
          border-top: 1px solid #333;
          margin-top: 50px;
          padding-top: 5px;
        }
        
        .footer-note {
          text-align: center;
          margin-top: 20px;
          font-family: 'Siemreap', sans-serif;
          font-size: 9px;
          color: #94a3b8;
        }
        
        .no-print {
          text-align: center; margin-top: 25px;
          padding-top: 15px; border-top: 1px dashed #cbd5e1;
        }
        .btn-print {
          padding: 12px 30px; font-size: 14px; cursor: pointer;
          background: #1e40af; color: white; border: none;
          border-radius: 8px; font-family: 'Siemreap', sans-serif;
          margin: 0 5px;
        }
        .btn-close {
          padding: 12px 30px; font-size: 14px; cursor: pointer;
          background: #64748b; color: white; border: none;
          border-radius: 8px; font-family: 'Siemreap', sans-serif;
          margin: 0 5px;
        }
        @media print { .no-print { display: none; } body { padding: 0; } }
      </style>
    </head>
    <body>
      <div class="header">
        <div class="header-left">
          <div class="logo-box">
            ${DB.settings.companyLogo ? `<img src="${DB.settings.companyLogo}">` : ''}
          </div>
          <div class="company-info">
            <div class="company-name-kh">ក្រុមហ៊ុន សុកន ត្រេនស្ព័ត ឯ.ក</div>
            <div class="company-name-en">SOKAN TRANSPORT PTE., LTD.</div>
          </div>
        </div>
        <div class="header-right">
          <div>ព្រះរាជាណាចក្រកម្ពុជា</div>
          <div>ជាតិ សាសនា ព្រះមហាក្សត្រ</div>
        </div>
      </div>
      
      <div class="title">របាយការណ៍ឯកសារ</div>
      <div class="subtitle">Documents Report - សរុប ${DB.documents.length} ឯកសារ</div>
      
      ${DOC_CATEGORIES.map(cat => {
        const docs = docsByCategory[cat.code] || [];
        if (!docs.length) return '';

        return `
          <div class="section">
            <div class="section-title">${cat.icon || '📄'} ${escapeHtml(locName(cat))} (${docs.length})</div>
            <table>
              <thead>
                <tr>
                  <th style="width: 40px;">ល.រ</th>
                  <th style="width: 80px;">កូដ</th>
                  <th>ឈ្មោះឯកសារ</th>
                  <th style="width: 80px;">ទំហំ</th>
                  <th style="width: 90px;">កាលបរិច្ឆេទ</th>
                </tr>
              </thead>
              <tbody>
                ${docs.map((d, idx) => `
                  <tr>
                    <td>${String(idx + 1).padStart(2, '0')}</td>
                    <td>${d.code || ''}</td>
                    <td class="name">${escapeHtml(d.title || d.file_name || '')}</td>
                    <td>${d.size || ''}</td>
                    <td>${d.created_at ? new Date(d.created_at).toLocaleDateString('en-GB') : ''}</td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        `;
      }).join('')}
      
      <div class="footer">
        <div class="signature-box">
          <div>ហត្ថលេខាអ្នករៀបចំ</div>
          <div class="signature-line"></div>
        </div>
        <div class="signature-box">
          <div>ហត្ថលេខានាយក</div>
          <div class="signature-line"></div>
        </div>
      </div>
      
      <div class="footer-note">
        បង្កើតនៅ ថ្ងៃទី ${new Date().getDate()} ខែ ${new Date().getMonth()+1} ឆ្នាំ ${new Date().getFullYear()}
      </div>
      
      <div class="no-print">
        <button onclick="window.print()" class="btn-print">🖨️ បោះពុម្ព / Save as PDF</button>
        <button onclick="window.close()" class="btn-close">✖️ បិទ</button>
      </div>
    </body>
    </html>
  `;
  
  printWindow.document.write(html);
  printWindow.document.close();
  toast('🖨️ ចុច Print ដើម្បី Save as PDF');
}
function uploadDocument(input) {
  Array.from(input.files).forEach(file => {
    const reader = new FileReader();
    reader.onload = (e) => {
      DB.documents.push({
        id: DB.nextId.doc++,
        code: 'DOC' + String(DB.nextId.doc).padStart(3, '0'),
        title: file.name.replace(/\.[^.]+$/, ''),
        type: file.type.split('/')[1] || 'file',
        size: (file.size/1024).toFixed(1) + ' KB',
        isPDF: file.type === 'application/pdf',
        data: e.target.result,
        file_name: file.name,
        created_at: new Date().toISOString()
      });
      saveDB(); renderDocuments();
      toast(`✅ ${file.name}`);
    };
    reader.readAsDataURL(file);
  });
}


// =====================================================
// ✅ ASSET DASHBOARD
// =====================================================
function renderAssetDashboard() {
  // ✅ Stats
  const totalAssets = DB.assets.length;
  const inUse = DB.assets.filter(a => a.status === 'in_use').length;
  const inStock = DB.assets.filter(a => a.status === 'in_stock').length;
  const underRepair = DB.assets.filter(a => a.status === 'under_repair').length;
  const lostAssets = DB.assets.filter(a => a.status === 'lost').length;
  const damagedAssets = DB.assets.filter(a => a.status === 'damaged').length;
  const disposedAssets = DB.assets.filter(a => a.status === 'disposed').length;
  
  // ✅ Value
  const totalValue = DB.assets.reduce((s,a) => s + (a.purchase_price || 0), 0);
  const inUseValue = DB.assets.filter(a => a.status === 'in_use').reduce((s,a) => s + (a.purchase_price || 0), 0);
  const lostValue = DB.assets.filter(a => a.status === 'lost').reduce((s,a) => s + (a.purchase_price || 0), 0);
  
  // ✅ Inventory
  const totalInventoryItems = DB.inventory.length;
  const lowStockItems = DB.inventory.filter(i => i.quantity <= i.min_stock && i.quantity > 0).length;
  const outOfStockItems = DB.inventory.filter(i => i.quantity === 0).length;
  const inventoryValue = DB.inventory.reduce((s,i) => s + (i.quantity * (i.unit_price || 0)), 0);
  
  // ✅ Warranty Expiring
  const warrantyExpiring = DB.assets.filter(a => {
    if (!a.warranty_expiry) return false;
    const days = Math.ceil((new Date(a.warranty_expiry) - new Date()) / (1000*60*60*24));
    return days >= 0 && days <= 90;
  }).length;
  
  const byGroup = {};
  DB.assets.forEach(a => {
    const g = a.category_group || 'Other';
    if (!byGroup[g]) byGroup[g] = { count: 0, value: 0 };
    byGroup[g].count++;
    byGroup[g].value += a.purchase_price || 0;
  });

  const byDept = {};
  DB.assets.filter(a => a.current_holder_id).forEach(a => {
    const emp = DB.employees.find(e => e.id === a.current_holder_id);
    if (emp) {
      const d = getDeptName(emp.department_id);
      if (!byDept[d]) byDept[d] = 0;
      byDept[d]++;
    }
  });

  const unitItem = currentLang === 'km' ? 'គ្រឿង' : 'items';
  const lblWarrantyExpiring = currentLang === 'km' ? 'ការធានាជិតផុត' : 'Warranty Expiring';
  const lblAlerts = currentLang === 'km' ? '🔔 ការជូនដំណឹង (Alerts)' : '🔔 Alerts';
  const lblByCat = currentLang === 'km' ? '📊 សម្ភារៈតាមប្រភេទ' : '📊 Assets by Category';
  const lblByDept = currentLang === 'km' ? '🏢 សម្ភារៈតាមផ្នែក' : '🏢 Assets by Department';
  const lblQuick = currentLang === 'km' ? '⚡ សកម្មភាពលឿន' : '⚡ Quick Actions';

  document.getElementById('pageContent').innerHTML = `
    <div class="space-y-4">
      <div>
        <h3 class="font-bold text-sm text-slate-600 mb-2">💼 ${t('assets')}</h3>
        <div class="grid grid-cols-2 md:grid-cols-4 gap-3">
          <div class="card card-click" onclick="showPage('assets')">
            <div class="flex items-center justify-between">
              <div>
                <div class="text-xs text-slate-500">${t('dashTotalAssets')}</div>
                <div class="text-2xl font-bold text-blue-600">${totalAssets}</div>
              </div>
              <div class="text-3xl">💼</div>
            </div>
          </div>
          <div class="card card-click" onclick="showPage('assets')">
            <div class="flex items-center justify-between">
              <div>
                <div class="text-xs text-slate-500">${t('stInUse')}</div>
                <div class="text-2xl font-bold text-green-600">${inUse}</div>
              </div>
              <div class="text-3xl">✅</div>
            </div>
          </div>
          <div class="card card-click" onclick="showPage('assets')">
            <div class="flex items-center justify-between">
              <div>
                <div class="text-xs text-slate-500">${t('stInStock')}</div>
                <div class="text-2xl font-bold text-cyan-600">${inStock}</div>
              </div>
              <div class="text-3xl">📦</div>
            </div>
          </div>
          <div class="card card-click" onclick="showPage('assets')">
            <div class="flex items-center justify-between">
              <div>
                <div class="text-xs text-slate-500">${t('totalValue')}</div>
                <div class="text-xl font-bold text-purple-600">$${totalValue.toLocaleString()}</div>
              </div>
              <div class="text-3xl">💰</div>
            </div>
          </div>
        </div>
      </div>

      <div class="grid grid-cols-2 md:grid-cols-4 gap-3">
        <div class="card">
          <div class="flex items-center gap-3">
            <div class="w-10 h-10 bg-orange-100 rounded-lg flex items-center justify-center text-xl">🔧</div>
            <div>
              <div class="text-xl font-bold text-orange-600">${underRepair}</div>
              <div class="text-xs text-slate-500">${t('stMaintenance')}</div>
            </div>
          </div>
        </div>
        <div class="card">
          <div class="flex items-center gap-3">
            <div class="w-10 h-10 bg-red-100 rounded-lg flex items-center justify-center text-xl">❌</div>
            <div>
              <div class="text-xl font-bold text-red-600">${lostAssets}</div>
              <div class="text-xs text-slate-500">${t('stLost')}</div>
            </div>
          </div>
        </div>
        <div class="card">
          <div class="flex items-center gap-3">
            <div class="w-10 h-10 bg-red-100 rounded-lg flex items-center justify-center text-xl">💔</div>
            <div>
              <div class="text-xl font-bold text-red-600">${damagedAssets}</div>
              <div class="text-xs text-slate-500">${t('stDamaged')}</div>
            </div>
          </div>
        </div>
        <div class="card">
          <div class="flex items-center gap-3">
            <div class="w-10 h-10 bg-gray-100 rounded-lg flex items-center justify-center text-xl">🗑️</div>
            <div>
              <div class="text-xl font-bold text-slate-600">${disposedAssets}</div>
              <div class="text-xs text-slate-500">${t('stDisposed')}</div>
            </div>
          </div>
        </div>
      </div>

      <div>
        <h3 class="font-bold text-sm text-slate-600 mb-2">📦 ${t('inventory')}</h3>
        <div class="grid grid-cols-2 md:grid-cols-4 gap-3">
          <div class="card card-click" onclick="showPage('inventory')">
            <div class="flex items-center justify-between">
              <div>
                <div class="text-xs text-slate-500">${t('invTotalItems')}</div>
                <div class="text-2xl font-bold text-blue-600">${totalInventoryItems}</div>
              </div>
              <div class="text-3xl">📦</div>
            </div>
          </div>
          <div class="card card-click" onclick="showPage('inventory')">
            <div class="flex items-center justify-between">
              <div>
                <div class="text-xs text-slate-500">${t('invLowBadge')}</div>
                <div class="text-2xl font-bold text-yellow-600">${lowStockItems}</div>
              </div>
              <div class="text-3xl">⚠️</div>
            </div>
          </div>
          <div class="card card-click" onclick="showPage('inventory')">
            <div class="flex items-center justify-between">
              <div>
                <div class="text-xs text-slate-500">${t('invOutBadge')}</div>
                <div class="text-2xl font-bold text-red-600">${outOfStockItems}</div>
              </div>
              <div class="text-3xl">🚫</div>
            </div>
          </div>
          <div class="card card-click" onclick="showPage('inventory')">
            <div class="flex items-center justify-between">
              <div>
                <div class="text-xs text-slate-500">${t('invValue')}</div>
                <div class="text-xl font-bold text-green-600">$${inventoryValue.toLocaleString()}</div>
              </div>
              <div class="text-3xl">💰</div>
            </div>
          </div>
        </div>
      </div>

      <div>
        <h3 class="font-bold text-sm text-slate-600 mb-2">${lblAlerts}</h3>
        <div class="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div class="card card-click ${lowStockItems > 0 ? 'border-l-4 border-yellow-500' : ''}" onclick="showPage('inventory')">
            <div class="flex items-center gap-3">
              <div class="text-3xl">⚠️</div>
              <div>
                <div class="text-sm font-medium">${t('invLowBadge')}</div>
                <div class="text-2xl font-bold text-yellow-600">${lowStockItems}</div>
              </div>
            </div>
          </div>
          <div class="card card-click ${warrantyExpiring > 0 ? 'border-l-4 border-orange-500' : ''}" onclick="showPage('reports')">
            <div class="flex items-center gap-3">
              <div class="text-3xl">🛡️</div>
              <div>
                <div class="text-sm font-medium">${lblWarrantyExpiring}</div>
                <div class="text-2xl font-bold text-orange-600">${warrantyExpiring}</div>
              </div>
            </div>
          </div>
          <div class="card card-click ${lostAssets > 0 ? 'border-l-4 border-red-500' : ''}" onclick="showPage('assets')">
            <div class="flex items-center gap-3">
              <div class="text-3xl">❌</div>
              <div>
                <div class="text-sm font-medium">${t('stLost')}</div>
                <div class="text-2xl font-bold text-red-600">${lostAssets}</div>
                ${lostValue > 0 ? `<div class="text-xs text-red-500">$${lostValue.toLocaleString()}</div>` : ''}
              </div>
            </div>
          </div>
        </div>
      </div>

      <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div class="card">
          <h4 class="font-bold text-sm mb-3 pb-2 border-b">${lblByCat}</h4>
          <div class="space-y-2">
            ${Object.entries(byGroup).sort((a,b) => b[1].count - a[1].count).map(([group, data]) => `
              <div class="flex items-center gap-3">
                <div class="flex-1">
                  <div class="flex justify-between text-xs mb-1">
                    <span class="font-medium">${escapeHtml(getCatalogLabel(MASTER_CATALOGS.assetCategoryGroup, group, group))}</span>
                    <span class="text-slate-500">${data.count} ${unitItem} | $${data.value.toLocaleString()}</span>
                  </div>
                  <div class="h-2 bg-slate-100 rounded-full overflow-hidden">
                    <div class="h-full bg-blue-500" style="width: ${totalAssets ? (data.count / totalAssets * 100).toFixed(0) : 0}%;"></div>
                  </div>
                </div>
              </div>
            `).join('') || `<div class="text-center text-slate-400 text-xs py-4">${t('empNoData')}</div>`}
          </div>
        </div>

        <div class="card">
          <h4 class="font-bold text-sm mb-3 pb-2 border-b">${lblByDept}</h4>
          <div class="space-y-2">
            ${Object.entries(byDept).sort((a,b) => b[1] - a[1]).map(([dept, count]) => `
              <div class="flex items-center gap-3">
                <div class="flex-1">
                  <div class="flex justify-between text-xs mb-1">
                    <span class="font-medium">${escapeHtml(dept)}</span>
                    <span class="text-slate-500">${count} ${unitItem}</span>
                  </div>
                  <div class="h-2 bg-slate-100 rounded-full overflow-hidden">
                    <div class="h-full bg-green-500" style="width: ${inUse ? (count / inUse * 100).toFixed(0) : 0}%;"></div>
                  </div>
                </div>
              </div>
            `).join('') || `<div class="text-center text-slate-400 text-xs py-4">${t('empNoData')}</div>`}
          </div>
        </div>
      </div>

      <div class="card">
        <h4 class="font-bold text-sm mb-3 pb-2 border-b">${lblQuick}</h4>
        <div class="grid grid-cols-2 md:grid-cols-4 gap-3">
          <button onclick="openAssetForm()" class="btn btn-primary">${t('assetAdd')}</button>
          <button onclick="openIssueModal()" class="btn btn-success">${t('assetIssue')}</button>
          <button onclick="openReturnModal()" class="btn btn-warning">${t('assetReturn')}</button>
          <button onclick="openTransferModal()" class="btn btn-secondary">${t('assetTransfer')}</button>
        </div>
      </div>
    </div>
  `;
}
// =====================================================
// ✅ ASSET HISTORY PAGE (កែសម្រួលឱ្យដំណើរការលើ Dark Mode និងបង្ហាញទិន្នន័យភ្លាម)
// =====================================================
function renderAssetHistory() {
  const departments = DB.departments || [];
  const branches = DB.branches || [];
  const allDepts = currentLang === 'km' ? '-- គ្រប់ផ្នែក --' : '-- All Departments --';
  const allBranches = currentLang === 'km' ? '-- គ្រប់សាខា --' : '-- All Branches --';
  const recordsWord = currentLang === 'km' ? 'កំណត់ត្រា' : 'records';

  document.getElementById('pageContent').innerHTML = `
    <div class="card">
      <div class="flex flex-wrap justify-between items-center gap-3 mb-4 pb-4 border-b">
        <div>
          <h3 class="font-bold text-lg">${t('pageAssetHistory')}</h3>
          <p class="text-xs text-slate-500 mt-1">${t('pageAssetHistorySub')} · ${t('total')} <span id="histTotalCount">0</span> ${recordsWord}</p>
        </div>
        <div class="flex gap-2 flex-wrap">
          <button onclick="exportAssetHistoryExcel()" class="btn btn-secondary btn-sm">${t('excelBtn')}</button>
          <button onclick="exportAssetHistoryPDF()" class="btn btn-secondary btn-sm">${t('pdfBtn')}</button>
        </div>
      </div>

      <div class="flex flex-wrap gap-2 mb-4">
        <input id="histSearch" oninput="filterAssetHistory()"
          placeholder="${escapeHtml(t('search'))}..."
          class="input" style="width:250px;">

        <select id="histDeptFilter" onchange="filterAssetHistory()" class="input" style="width:180px;">
          <option value="">${allDepts}</option>
          ${departments.map(d => `<option value="${d.id}">${escapeHtml(locName(d))}</option>`).join('')}
        </select>

        <select id="histBranchFilter" onchange="filterAssetHistory()" class="input" style="width:180px;">
          <option value="">${allBranches}</option>
          ${branches.map(b => `<option value="${b.id}">${escapeHtml(locName(b))}</option>`).join('')}
        </select>
      </div>

      <div class="max-h-[70vh] overflow-y-auto pr-2" id="histContainer">
        <div class="relative pl-6">
          <div class="absolute left-2 top-0 bottom-0 w-0.5 bg-blue-200 dark:bg-slate-700"></div>
          <div id="histList"></div>
        </div>
      </div>
    </div>
  `;

  filterAssetHistory();
}

// =====================================================
// ✅ FILTER ASSET HISTORY (ដំណើរការតាម Filter)
// =====================================================
function filterAssetHistory() {
  const q = (document.getElementById('histSearch')?.value || '').toLowerCase();
  const deptId = +document.getElementById('histDeptFilter')?.value || null;
  const branchId = +document.getElementById('histBranchFilter')?.value || null;

  const history = (DB.assetHistory || []).slice().reverse();
  
  // ✅ ចម្រាញ់ទិន្នន័យតាម Filter
  const filtered = history.filter(h => {
    const asset = DB.assets.find(a => a.id === h.asset_id);
    if (!asset) return false;
    
    // ពិនិត្យឈ្មោះ ឬ Asset ID
    const matchQ = !q || 
      (asset.asset_id || '').toLowerCase().includes(q) || 
      (asset.item_name || '').toLowerCase().includes(q);
      
    // ពិនិត្យផ្នែក (ផ្អែកលើអ្នកកាន់បច្ចុប្បន្ន)
    let matchDept = true;
    if (deptId) {
      if (!asset.current_holder_id) {
        matchDept = false;
      } else {
        const holder = DB.employees.find(e => e.id === asset.current_holder_id);
        matchDept = holder && holder.department_id === deptId;
      }
    }
    
    // ពិនិត្យសាខា (ផ្អែកលើអ្នកកាន់បច្ចុប្បន្ន)
    let matchBranch = true;
    if (branchId) {
      if (!asset.current_holder_id) {
        matchBranch = false;
      } else {
        const holder = DB.employees.find(e => e.id === asset.current_holder_id);
        matchBranch = holder && holder.branch_id === branchId;
      }
    }
    
    return matchQ && matchDept && matchBranch;
  });

  // បង្ហាញចំនួនសរុប
  const countEl = document.getElementById('histTotalCount');
  if (countEl) countEl.textContent = filtered.length;

  const icons = {
    created: '🆕', updated: '✏️', issued: '📤', returned: '📥',
    transferred: '🔄', repaired: '🔧', lost: '❌', damaged: '💔', disposed: '🗑️'
  };
  const colors = {
    created: '#16a34a', updated: '#3b82f6', issued: '#8b5cf6', returned: '#f59e0b',
    transferred: '#06b6d4', repaired: '#f97316', lost: '#dc2626', damaged: '#ef4444', disposed: '#64748b'
  };

  const listEl = document.getElementById('histList');
  if (!listEl) return;

  listEl.innerHTML = filtered.length ? filtered.map(h => {
    const asset = DB.assets.find(a => a.id === h.asset_id);
    const user = DB.users.find(u => u.id === h.user_id);
    const actionLabel = locAssetAction(h.action);

    return `
      <div class="relative mb-4" data-asset-id="${asset?.asset_id || ''}">
        <div class="absolute -left-4 top-2 w-4 h-4 rounded-full border-2 border-white dark:border-slate-800 shadow"
          style="background: ${colors[h.action] || '#64748b'};"></div>
        <div class="ml-4 p-3 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg hover:shadow-md transition">
          <div class="flex items-start gap-3">
            <div class="text-2xl">${icons[h.action] || '📝'}</div>
            <div class="flex-1">
              <div class="font-medium text-sm text-slate-800 dark:text-slate-100">
                ${escapeHtml(asset?.item_name || 'Unknown')}
                <span class="font-mono text-xs text-blue-600 dark:text-blue-400 ml-2">${escapeHtml(asset?.asset_id || '')}</span>
                <span class="badge badge-blue ml-2 text-xs">${escapeHtml(actionLabel)}</span>
              </div>
              <div class="text-xs text-slate-600 dark:text-slate-400 mt-1">${escapeHtml(h.description)}</div>
              <div class="flex gap-3 mt-2 text-xs text-slate-400 dark:text-slate-500">
                <span>👤 ${escapeHtml(user?.name || 'System')}</span>
                <span>🕐 ${new Date(h.created_at).toLocaleString()}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    `;
  }).join('') : `
    <div class="text-center py-12 text-slate-400 dark:text-slate-500">
      <div class="text-4xl mb-3">📜</div>
      <p>${t('empNoData')}</p>
    </div>
  `;
}

function exportAssetHistoryExcel() {
  const q = (document.getElementById('histSearch')?.value || '').toLowerCase();
  const deptId = +document.getElementById('histDeptFilter')?.value || null;
  const branchId = +document.getElementById('histBranchFilter')?.value || null;

  const history = (DB.assetHistory || []).slice().reverse();

  const filtered = history.filter(h => {
    const asset = DB.assets.find(a => a.id === h.asset_id);
    if (!asset) return false;

    const matchQ = !q || (asset.asset_id || '').toLowerCase().includes(q) || (asset.item_name || '').toLowerCase().includes(q);

    let matchDept = true;
    if (deptId) {
      const holder = asset.current_holder_id ? DB.employees.find(e => e.id === asset.current_holder_id) : null;
      matchDept = holder && holder.department_id === deptId;
    }

    let matchBranch = true;
    if (branchId) {
      const holder = asset.current_holder_id ? DB.employees.find(e => e.id === asset.current_holder_id) : null;
      matchBranch = holder && holder.branch_id === branchId;
    }

    return matchQ && matchDept && matchBranch;
  });

  if (!filtered.length) {
    toast('❌ ' + t('empNoData'), 'error');
    return;
  }

  const data = filtered.map(h => {
    const asset = DB.assets.find(a => a.id === h.asset_id);
    const user = DB.users.find(u => u.id === h.user_id);
    const holder = asset?.current_holder_id ? DB.employees.find(e => e.id === asset.current_holder_id) : null;
    const br = holder ? DB.branches.find(b => b.id === holder.branch_id) : null;

    return {
      [t('date')]: new Date(h.created_at).toLocaleString(),
      [t('assetCode')]: asset?.asset_id || '',
      [t('assetName')]: asset?.item_name || '',
      [t('auditAction')]: locAssetAction(h.action),
      [t('auditDetails')]: h.description,
      [t('assetHolder')]: holder?.full_name || '-',
      [t('department')]: holder ? getDeptName(holder.department_id) : '-',
      [t('empBranch')]: br ? locName(br) : '-',
      [t('auditUser')]: user?.name || 'System'
    };
  });

  exportXLSX(data, 'Asset_History');
}

// =====================================================
// ✅ EXPORT ASSET HISTORY - PDF (HTML Print + Khmer Fonts)
// =====================================================
function exportAssetHistoryPDF() {
  const q = (document.getElementById('histSearch')?.value || '').toLowerCase();
  const deptId = +document.getElementById('histDeptFilter')?.value || null;
  const branchId = +document.getElementById('histBranchFilter')?.value || null;

  const history = (DB.assetHistory || []).slice().reverse();
  
  const filtered = history.filter(h => {
    const asset = DB.assets.find(a => a.id === h.asset_id);
    if (!asset) return false;
    
    const matchQ = !q || (asset.asset_id || '').toLowerCase().includes(q) || (asset.item_name || '').toLowerCase().includes(q);
    
    let matchDept = true;
    if (deptId) {
      const holder = asset.current_holder_id ? DB.employees.find(e => e.id === asset.current_holder_id) : null;
      matchDept = holder && holder.department_id === deptId;
    }
    
    let matchBranch = true;
    if (branchId) {
      const holder = asset.current_holder_id ? DB.employees.find(e => e.id === asset.current_holder_id) : null;
      matchBranch = holder && holder.branch_id === branchId;
    }
    
    return matchQ && matchDept && matchBranch;
  });

  if (!filtered.length) {
    toast('❌ គ្មានទិន្នន័យ', 'error');
    return;
  }

  const printWindow = window.open('', '_blank');
  if (!printWindow) {
    toast('❌ Browser បិទ Popup', 'error');
    return;
  }

  const html = `
    <!DOCTYPE html>
    <html lang="km">
    <head>
      <meta charset="UTF-8">
      <title>Asset History Report</title>
      <link href="https://fonts.googleapis.com/css2?family=Moul&family=Siemreap&display=swap" rel="stylesheet">
      <style>
        @page { size: A4 landscape; margin: 8mm; }
        * { box-sizing: border-box; }
        body {
          font-family: 'Siemreap', sans-serif; /* ✅ Font ខ្លឹមសារខាងក្រោម */
          margin: 0; padding: 15px;
          color: #1e293b; font-size: 11px;
        }
        
        .header {
          display: flex; justify-content: space-between;
          align-items: flex-start; margin-bottom: 15px;
          padding-bottom: 12px; border-bottom: 2px solid #1e40af;
          min-height: 100px;
        }
        .header-left {
          display: flex; flex-direction: column;
          align-items: center; text-align: center; width: 250px;
        }
        .logo-box {
          width: 70px; height: 70px;
          display: flex; align-items: center; justify-content: center;
          margin-bottom: 6px;
        }
        .logo-box img { width: 100%; height: 100%; object-fit: contain; }
        .company-info { text-align: center; width: 100%; }
        
        .company-name-kh {
          font-family: 'Moul', serif; /* ✅ Khmer OS Muol Light */
          font-size: 12px; color: #1e40af; margin: 0; line-height: 1.5;
        }
        .company-name-en {
          font-family: 'Moul', serif; /* ✅ Khmer OS Muol Light */
          font-size: 10px; color: #1e40af; margin: 3px 0 0;
        }
        .header-right {
          text-align: center; font-family: 'Moul', serif; /* ✅ Khmer OS Muol Light */
          font-size: 13px; line-height: 1.8; color: #1e40af; padding-top: 8px;
        }
        
        .title {
          font-family: 'Moul', serif; /* ✅ Khmer OS Muol Light */
          font-size: 16px; margin: 15px 0 5px; text-align: center; color: #1e40af;
        }
        .subtitle {
          font-family: 'Moul', serif; /* ✅ Khmer OS Muol Light */
          font-size: 12px; margin: 0 0 15px; text-align: center; color: #1e40af;
        }
        
        table {
          width: 100%; border-collapse: collapse;
          font-family: 'Siemreap', sans-serif; /* ✅ Khmer OS Siemreap */
          font-size: 10px;
        }
        th, td {
          border: 1px solid #333; padding: 5px 6px;
          text-align: center; vertical-align: middle;
        }
        th {
          background: #1e40af; color: white;
          font-family: 'Moul', serif; /* ✅ Khmer OS Muol Light */
          font-size: 9px; line-height: 1.4;
        }
        td.name { text-align: left; padding-left: 8px; }
        
        .footer {
          margin-top: 20px; text-align: right;
          font-family: 'Siemreap', sans-serif; font-size: 11px;
        }
        .no-print {
          text-align: center; margin-top: 25px;
          padding-top: 15px; border-top: 1px dashed #cbd5e1;
        }
        .btn-print {
          padding: 12px 30px; font-size: 14px; cursor: pointer;
          background: #1e40af; color: white; border: none;
          border-radius: 8px; font-family: 'Siemreap', sans-serif;
          margin: 0 5px;
        }
        .btn-close {
          padding: 12px 30px; font-size: 14px; cursor: pointer;
          background: #64748b; color: white; border: none;
          border-radius: 8px; font-family: 'Siemreap', sans-serif;
          margin: 0 5px;
        }
        @media print { .no-print { display: none; } body { padding: 0; } }
      </style>
    </head>
    <body>
      <div class="header">
        <div class="header-left">
          <div class="logo-box">
            ${DB.settings.companyLogo ? `<img src="${DB.settings.companyLogo}">` : ''}
          </div>
          <div class="company-info">
            <div class="company-name-kh">ក្រុមហ៊ុន សុកន ត្រេនស្ព័ត ឯ.ក</div>
            <div class="company-name-en">SOKAN TRANSPORT PTE., LTD.</div>
          </div>
        </div>
        <div class="header-right">
          <div>ព្រះរាជាណាចក្រកម្ពុជា</div>
          <div>ជាតិ សាសនា ព្រះមហាក្សត្រ</div>
        </div>
      </div>
      
      <div class="title">របាយការណ៍ប្រវត្តិសម្ភារៈ</div>
      <div class="subtitle">Asset History Report - គិតត្រឹមថ្ងៃទី ${new Date().getDate()} ខែ ${new Date().getMonth()+1} ឆ្នាំ ${new Date().getFullYear()}</div>
      
      <table>
        <thead>
          <tr>
            <th>ល.រ</th>
            <th>កាលបរិច្ឆេទ</th>
            <th>Asset ID</th>
            <th>ឈ្មោះសម្ភារៈ</th>
            <th>សកម្មភាព</th>
            <th>ការពិពណ៌នា</th>
            <th>អ្នកកាន់បច្ចុប្បន្ន</th>
            <th>ផ្នែក</th>
            <th>សាខា</th>
            <th>អ្នកប្រើប្រាស់</th>
          </tr>
        </thead>
        <tbody>
          ${filtered.map((h, idx) => {
            const asset = DB.assets.find(a => a.id === h.asset_id);
            const user = DB.users.find(u => u.id === h.user_id);
            const holder = asset?.current_holder_id ? DB.employees.find(e => e.id === asset.current_holder_id) : null;
            
            return `
              <tr>
                <td>${String(idx + 1).padStart(2, '0')}</td>
                <td>${new Date(h.created_at).toLocaleDateString()}</td>
                <td>${escapeHtml(asset?.asset_id || '-')}</td>
                <td class="name">${escapeHtml(asset?.item_name || '-')}</td>
                <td>${escapeHtml(h.action || '')}</td>
                <td class="name">${escapeHtml(h.description || '-')}</td>
                <td class="name">${escapeHtml(holder?.full_name || '-')}</td>
                <td>${holder ? getDeptName(holder.department_id) : '-'}</td>
                <td>${holder ? (DB.branches.find(b => b.id === holder.branch_id)?.name || '-') : '-'}</td>
                <td>${escapeHtml(user?.name || 'System')}</td>
              </tr>
            `;
          }).join('')}
        </tbody>
      </table>
      
      <div class="footer">
        បានធ្វើនៅ ថ្ងៃទី ${new Date().getDate()} ខែ ${new Date().getMonth()+1} ឆ្នាំ ${new Date().getFullYear()}
      </div>
      
      <div class="no-print">
        <button onclick="window.print()" class="btn-print">🖨️ បោះពុម្ព / Save as PDF</button>
        <button onclick="window.close()" class="btn-close">✖️ បិទ</button>
      </div>
    </body>
    </html>
  `;

  printWindow.document.write(html);
  printWindow.document.close();
  toast('🖨️ ចុច Print ដើម្បី Save as PDF');
}
 
// =====================================================
// ✅ ASSET ISSUES PAGE (ប្រគល់/ផ្ទេរ/ប្រគល់ត្រឡប់)
// =====================================================
function renderAssetIssues() {
  const issues = DB.assetIssues || [];
  const returns = DB.assetReturns || [];
  const transfers = DB.assetTransfers || [];
  const repairs = DB.assetMaintenance || [];
  const lost = DB.assetLost || [];
  const damaged = DB.assetDamages || [];
  const disposals = DB.assetDisposals || [];
  const counts = DB.assetStockCounts || [];
  const activeIssues = issues.filter(i => i.status === 'active');
  const km = currentLang === 'km';

  const lblTotalIssued = km ? 'ប្រគល់សរុប' : 'Total Issued';
  const lblHolding = km ? 'កំពុងកាន់' : 'Holding';
  const lblTotalTransfer = km ? 'ផ្ទេរសរុប' : 'Transfers';
  const lblReturned = km ? 'ប្រគល់ត្រឡប់' : 'Returned';
  const lblFrom = km ? 'ពី' : 'From';
  const lblTo = km ? 'ទៅ' : 'To';
  const lblMissingParts = km ? 'គ្រឿងខ្វះ' : 'Missing Parts';
  const lblDamage = km ? 'ការខូចខាត' : 'Damage';

  document.getElementById('pageContent').innerHTML = `
    <div class="card">
      <div class="flex flex-wrap justify-between items-center gap-3 mb-4 pb-4 border-b">
        <div>
          <h3 class="font-bold text-lg">${t('pageAssetIssues')}</h3>
          <p class="text-xs text-slate-500 mt-1">${t('pageAssetIssuesSub')}</p>
        </div>
        <div class="flex gap-2 flex-wrap">
          <button onclick="exportIssueReportExcel()" class="btn btn-secondary btn-sm">${t('excelBtn')}</button>
          <button onclick="exportIssueReportPDF2()" class="btn btn-secondary btn-sm">${t('pdfBtn')}</button>
          <button onclick="openIssueModal()" class="btn btn-success btn-sm">${t('assetIssue')}</button>
          <button onclick="openReturnModal()" class="btn btn-warning btn-sm">${t('assetReturn')}</button>
          <button onclick="openTransferModal()" class="btn btn-primary btn-sm">${t('assetTransfer')}</button>
          <button onclick="openAssetRepairModal()" class="btn btn-secondary btn-sm">🔧 ${km ? 'ជួសជុល' : 'Repair'}</button>
          <button onclick="openAssetIncidentModal()" class="btn btn-danger btn-sm">⚠️ ${km ? 'បាត់/ខូច' : 'Lost/Damaged'}</button>
          <button onclick="openEmployeeDeductionModal()" class="btn btn-danger btn-sm">💸 ${km ? '+ កាត់លុយបាត់/ខូច' : '+ Salary Deduction'}</button>
          <button onclick="openAssetDisposalModal()" class="btn btn-secondary btn-sm">🗑️ ${km ? 'បោះបង់' : 'Dispose'}</button>
          <button onclick="openStockCountModal()" class="btn btn-secondary btn-sm">🔢 ${km ? 'រាប់ស្តុក' : 'Stock Count'}</button>
        </div>
      </div>

      <div class="grid grid-cols-2 md:grid-cols-6 gap-3 mb-4">
        <div class="text-center p-3 bg-blue-50 rounded-lg">
          <div class="text-xl font-bold text-blue-600">${issues.length}</div>
          <div class="text-xs text-slate-500">${lblTotalIssued}</div>
        </div>
        <div class="text-center p-3 bg-green-50 rounded-lg">
          <div class="text-xl font-bold text-green-600">${activeIssues.length}</div>
          <div class="text-xs text-slate-500">${lblHolding}</div>
        </div>
        <div class="text-center p-3 bg-purple-50 rounded-lg">
          <div class="text-xl font-bold text-purple-600">${transfers.length}</div>
          <div class="text-xs text-slate-500">${lblTotalTransfer}</div>
        </div>
        <div class="text-center p-3 bg-yellow-50 rounded-lg">
          <div class="text-xl font-bold text-yellow-600">${returns.length}</div>
          <div class="text-xs text-slate-500">${lblReturned}</div>
        </div>
        <div class="text-center p-3 bg-orange-50 rounded-lg">
          <div class="text-xl font-bold text-orange-600">${repairs.length}</div>
          <div class="text-xs text-slate-500">${km ? 'ជួសជុល' : 'Repairs'}</div>
        </div>
        <div class="text-center p-3 bg-red-50 rounded-lg">
          <div class="text-xl font-bold text-red-600">${lost.length + damaged.length}</div>
          <div class="text-xs text-slate-500">${km ? 'បាត់ / ខូច' : 'Lost/Dmg'}</div>
        </div>
      </div>

      <div class="flex gap-1.5 border-b mb-4 overflow-x-auto">
        <button onclick="switchIssueTab('issues')" id="tab-issues" class="tab-btn active">${t('assetIssue')} (${issues.length})</button>
        <button onclick="switchIssueTab('transfers')" id="tab-transfers" class="tab-btn">${t('assetTransfer')} (${transfers.length})</button>
        <button onclick="switchIssueTab('returns')" id="tab-returns" class="tab-btn">${t('assetReturn')} (${returns.length})</button>
        <button onclick="switchIssueTab('repairs')" id="tab-repairs" class="tab-btn">🔧 ${km ? 'ជួសជុល' : 'Repairs'} (${repairs.length})</button>
        <button onclick="switchIssueTab('incidents')" id="tab-incidents" class="tab-btn">⚠️ ${km ? 'បាត់/ខូច' : 'Lost/Dmg'} (${lost.length + damaged.length})</button>
        <button onclick="switchIssueTab('deductions')" id="tab-deductions" class="tab-btn">💸 ${km ? 'កាត់លុយបាត់/ខូច' : 'Deductions'} (${(DB.employeeDeductions || []).length})</button>
        <button onclick="switchIssueTab('disposals')" id="tab-disposals" class="tab-btn">🗑️ ${km ? 'បោះបង់' : 'Disposal'} (${disposals.length})</button>
        <button onclick="switchIssueTab('counts')" id="tab-counts" class="tab-btn">🔢 ${km ? 'រាប់ស្តុក' : 'Counts'} (${counts.length})</button>
      </div>

      <div id="content-issues" class="tab-content">
        <div class="overflow-x-auto">
          <table class="w-full text-sm">
            <thead class="bg-slate-50 border-b-2">
              <tr>
                <th class="text-left p-2">${t('code')}</th>
                <th class="text-left p-2">${t('assetName')}</th>
                <th class="text-left p-2">${t('employee')}</th>
                <th class="text-left p-2">${t('department')}</th>
                <th class="text-left p-2">${t('date')}</th>
                <th class="text-center p-2">${t('status')}</th>
                <th class="text-right p-2">${t('actions')}</th>
              </tr>
            </thead>
            <tbody>
              ${issues.length ? issues.slice().reverse().map(i => `
                <tr class="border-b hover:bg-slate-50">
                  <td class="p-2 font-mono text-xs text-blue-600">${escapeHtml(i.code)}</td>
                  <td class="p-2"><div class="font-medium">${escapeHtml(i.asset_name)}</div><div class="text-xs text-slate-500 font-mono">${escapeHtml(i.asset_code)}</div></td>
                  <td class="p-2">${escapeHtml(i.employee_name)}</td>
                  <td class="p-2 text-xs">${escapeHtml(i.department_name || '-')}</td>
                  <td class="p-2 text-xs">${i.issue_date}</td>
                  <td class="p-2 text-center">${i.status === 'active' ? `<span class="badge badge-green">${lblHolding}</span>` : `<span class="badge badge-gray">${lblReturned}</span>`}</td>
                  <td class="p-2 text-right">${i.status === 'active' ? `<button onclick="openReturnModal(${i.asset_id})" class="text-amber-600 hover:bg-amber-50 px-2 py-1 rounded text-xs">📥 ${t('assetReturn')}</button>` : ''}</td>
                </tr>
              `).join('') : `<tr><td colspan="7" class="text-center p-8 text-slate-400">${t('empNoData')}</td></tr>`}
            </tbody>
          </table>
        </div>
      </div>

      <div id="content-transfers" class="tab-content hidden">
        <div class="overflow-x-auto">
          <table class="w-full text-sm">
            <thead class="bg-slate-50 border-b-2">
              <tr><th class="text-left p-2">${t('code')}</th><th class="text-left p-2">${t('assetName')}</th><th class="text-left p-2">${lblFrom}</th><th class="text-left p-2">${lblTo}</th><th class="text-left p-2">${t('date')}</th><th class="text-left p-2">${t('leaveReason')}</th></tr>
            </thead>
            <tbody>
              ${transfers.length ? transfers.slice().reverse().map(tr => `
                <tr class="border-b hover:bg-slate-50">
                  <td class="p-2 font-mono text-xs text-purple-600">${escapeHtml(tr.code)}</td>
                  <td class="p-2"><div class="font-medium">${escapeHtml(tr.asset_name)}</div><div class="text-xs text-slate-500 font-mono">${escapeHtml(tr.asset_code)}</div></td>
                  <td class="p-2 text-xs"><div>${escapeHtml(tr.from_employee_name || 'Warehouse')}</div><div class="text-slate-500">${escapeHtml(tr.from_location_name || '')}</div></td>
                  <td class="p-2 text-xs"><div>${escapeHtml(tr.to_employee_name)}</div><div class="text-slate-500">${escapeHtml(tr.to_department_name || '')}</div></td>
                  <td class="p-2 text-xs">${tr.transfer_date}</td>
                  <td class="p-2 text-xs">${escapeHtml(tr.reason || '-')}</td>
                </tr>
              `).join('') : `<tr><td colspan="6" class="text-center p-8 text-slate-400">${t('empNoData')}</td></tr>`}
            </tbody>
          </table>
        </div>
      </div>

      <div id="content-returns" class="tab-content hidden">
        <div class="overflow-x-auto">
          <table class="w-full text-sm">
            <thead class="bg-slate-50 border-b-2">
              <tr><th class="text-left p-2">${t('code')}</th><th class="text-left p-2">${t('assetName')}</th><th class="text-left p-2">${t('employee')}</th><th class="text-left p-2">${t('date')}</th><th class="text-center p-2">${t('assetCondition')}</th><th class="text-left p-2">${lblMissingParts}</th><th class="text-left p-2">${lblDamage}</th></tr>
            </thead>
            <tbody>
              ${returns.length ? returns.slice().reverse().map(r => `
                <tr class="border-b hover:bg-slate-50">
                  <td class="p-2 font-mono text-xs text-amber-600">${escapeHtml(r.code)}</td>
                  <td class="p-2"><div class="font-medium">${escapeHtml(r.asset_name)}</div><div class="text-xs text-slate-500 font-mono">${escapeHtml(r.asset_code)}</div></td>
                  <td class="p-2 text-xs">${escapeHtml(r.employee_name || '-')}</td>
                  <td class="p-2 text-xs">${r.return_date}</td>
                  <td class="p-2 text-center"><span class="badge badge-gray">${escapeHtml(locAssetCondition(r.condition || 'good'))}</span></td>
                  <td class="p-2 text-xs text-red-600">${escapeHtml(r.missing_parts || '-')}</td>
                  <td class="p-2 text-xs text-red-600">${escapeHtml(r.damage || '-')}</td>
                </tr>
              `).join('') : `<tr><td colspan="7" class="text-center p-8 text-slate-400">${t('empNoData')}</td></tr>`}
            </tbody>
          </table>
        </div>
      </div>

      <div id="content-repairs" class="tab-content hidden">
        <div class="overflow-x-auto">
          <table class="w-full text-sm">
            <thead class="bg-slate-50 border-b-2">
              <tr><th class="text-left p-2">${t('assetCode')}</th><th class="text-left p-2">${t('assetName')}</th><th class="text-left p-2">${km ? 'បញ្ហា' : 'Problem'}</th><th class="text-left p-2">${km ? 'ជាង/អ្នកជួសជុល' : 'Technician'}</th><th class="text-right p-2">${km ? 'ថ្លៃ ($)' : 'Cost ($)'}</th><th class="text-left p-2">${t('date')}</th><th class="text-center p-2">${t('status')}</th><th class="text-right p-2">${t('actions')}</th></tr>
            </thead>
            <tbody>
              ${repairs.length ? repairs.slice().reverse().map(m => `
                <tr class="border-b hover:bg-slate-50">
                  <td class="p-2 font-mono text-xs text-blue-600">${escapeHtml(m.asset_code)}</td>
                  <td class="p-2 font-medium">${escapeHtml(m.asset_name)}</td>
                  <td class="p-2 text-xs">${escapeHtml(m.problem || '-')}</td>
                  <td class="p-2 text-xs">${escapeHtml(m.technician || '-')}</td>
                  <td class="p-2 text-right font-mono-num">$${Number(m.cost || 0).toFixed(2)}</td>
                  <td class="p-2 text-xs">${m.repair_date || '-'}</td>
                  <td class="p-2 text-center"><span class="badge ${m.status === 'completed' ? 'badge-green' : 'badge-yellow'}">${m.status === 'completed' ? (km ? 'រួចរាល់' : 'Completed') : (km ? 'កំពុងជួសជុល' : 'In Repair')}</span></td>
                  <td class="p-2 text-right">${m.status !== 'completed' ? `<button onclick="completeAssetRepair(${m.id})" class="btn btn-success btn-sm">✓ ${km ? 'បញ្ចប់' : 'Finish'}</button>` : ''}</td>
                </tr>
              `).join('') : `<tr><td colspan="8" class="text-center p-8 text-slate-400">${t('empNoData')}</td></tr>`}
            </tbody>
          </table>
        </div>
      </div>

      <div id="content-incidents" class="tab-content hidden">
        <div class="overflow-x-auto">
          <table class="w-full text-sm">
            <thead class="bg-slate-50 border-b-2">
              <tr><th class="text-left p-2">${t('category')}</th><th class="text-left p-2">${t('assetCode')}</th><th class="text-left p-2">${t('assetName')}</th><th class="text-left p-2">${t('employee')}</th><th class="text-left p-2">${t('date')}</th><th class="text-right p-2">${km ? 'តម្លៃខូចខាត ($)' : 'Loss/Cost ($)'}</th><th class="text-left p-2">${t('notes')}</th><th class="text-right p-2">${t('actions')}</th></tr>
            </thead>
            <tbody>
              ${(lost.length || damaged.length) ? [
                ...lost.map(l => `<tr class="border-b hover:bg-slate-50"><td class="p-2"><span class="badge badge-red">${t('stLost')}</span></td><td class="p-2 font-mono text-xs">${escapeHtml(l.asset_code || '-')}</td><td class="p-2 font-medium">${escapeHtml(l.asset_name)}</td><td class="p-2 text-xs">${escapeHtml(l.employee_name || '-')}</td><td class="p-2 text-xs">${l.date_lost || '-'}</td><td class="p-2 text-right font-mono-num text-red-600">$${Number(l.cost || 0).toFixed(2)}</td><td class="p-2 text-xs">${escapeHtml(l.description || '-')}</td><td class="p-2 text-right"><button onclick="openEmployeeDeductionModal({employee_id:${l.employee_id||'null'},asset_id:${l.asset_id||'null'},type:'lost',cost:${Number(l.cost||0)},date:'${escapeHtml(l.date_lost||'')}'})" class="btn btn-danger btn-sm">💸 ${km ? 'កាត់លុយ' : 'Deduct'}</button></td></tr>`),
                ...damaged.map(d => `<tr class="border-b hover:bg-slate-50"><td class="p-2"><span class="badge badge-yellow">${t('stDamaged')}</span></td><td class="p-2 font-mono text-xs">${escapeHtml(d.asset_code || '-')}</td><td class="p-2 font-medium">${escapeHtml(d.asset_name)}</td><td class="p-2 text-xs">${escapeHtml(d.user_name || '-')}</td><td class="p-2 text-xs">${d.damage_date || '-'}</td><td class="p-2 text-right font-mono-num text-orange-600">$${Number(d.repair_cost || 0).toFixed(2)}</td><td class="p-2 text-xs">${escapeHtml(d.description || '-')}</td><td class="p-2 text-right"><button onclick="openEmployeeDeductionModal({employee_id:${d.user_id||'null'},asset_id:${d.asset_id||'null'},type:'damaged',cost:${Number(d.repair_cost||0)},date:'${escapeHtml(d.damage_date||'')}'})" class="btn btn-danger btn-sm">💸 ${km ? 'កាត់លុយ' : 'Deduct'}</button></td></tr>`)
              ].join('') : `<tr><td colspan="8" class="text-center p-8 text-slate-400">${t('empNoData')}</td></tr>`}
            </tbody>
          </table>
        </div>
      </div>

      <div id="content-deductions" class="tab-content hidden">
        <div class="overflow-x-auto">
          <table class="w-full text-sm">
            <thead class="bg-slate-50 border-b-2">
              <tr>
                <th class="text-left p-2">${t('code')}</th>
                <th class="text-left p-2">${km ? 'សាមីខ្លួន' : 'Employee'}</th>
                <th class="text-left p-2">${km ? 'សម្ភារៈ/ករណី' : 'Asset & Type'}</th>
                <th class="text-center p-2">${km ? 'រយៈពេលប្រើ' : 'Usage'}</th>
                <th class="text-right p-2">${km ? 'តម្លៃដើម ($)' : 'Original ($)'}</th>
                <th class="text-center p-2">${km ? '% កាត់' : 'Rate %'}</th>
                <th class="text-right p-2">${km ? 'កាត់សរុប / ខែ' : 'Total / Mo'}</th>
                <th class="text-center p-2">${t('status')}</th>
                <th class="text-right p-2">${t('actions')}</th>
              </tr>
            </thead>
            <tbody>
              ${(DB.employeeDeductions || []).length ? (DB.employeeDeductions || []).slice().reverse().map(ded => `
                <tr class="border-b hover:bg-slate-50">
                  <td class="p-2 font-mono text-xs font-bold text-blue-600">${escapeHtml(ded.code)}</td>
                  <td class="p-2">
                    <div class="font-medium">${escapeHtml(ded.employee_name)}</div>
                    <div class="text-xs text-slate-500">${escapeHtml(ded.employee_code || '')} ${ded.plate_no ? '· ' + escapeHtml(ded.plate_no) : ''}</div>
                  </td>
                  <td class="p-2">
                    <div class="font-medium">${escapeHtml(ded.asset_name)}</div>
                    <div class="text-xs ${ded.incident_type === 'lost' ? 'text-red-600' : 'text-orange-600'} font-semibold">${ded.incident_type === 'lost' ? (km ? 'បាត់បង់' : 'Lost') : (km ? 'ខូចខាត' : 'Damaged')} · ${ded.incident_date}</div>
                  </td>
                  <td class="p-2 text-center font-mono-num text-xs">${ded.usage_months} ${km ? 'ខែ' : 'mo'}</td>
                  <td class="p-2 text-right font-mono-num">$${Number(ded.original_price || 0).toFixed(2)}</td>
                  <td class="p-2 text-center font-mono-num font-bold text-red-600">${Number(ded.charge_percent || 0)}%</td>
                  <td class="p-2 text-right font-mono-num">
                    <div class="font-bold text-red-600">$${Number(ded.deduction_amount || 0).toFixed(2)}</div>
                    <div class="text-[11px] text-slate-500">$${Number(ded.monthly_deduction || 0).toFixed(2)}/${km ? 'ខែ' : 'mo'} (${ded.installment_months}x)</div>
                  </td>
                  <td class="p-2 text-center"><span class="badge ${ded.status === 'settled' ? 'badge-green' : 'badge-yellow'}">${ded.status === 'settled' ? (km ? 'កាត់រួចរាល់' : 'Settled') : (km ? 'កំពុងកាត់' : 'Deducting')}</span></td>
                  <td class="p-2 text-right whitespace-nowrap">
                    <button onclick="printEmployeeDeductionPDF(${ded.id})" class="btn btn-primary btn-sm" title="Print">🖨️ ${km ? 'ព្រីន' : 'Print'}</button>
                    ${ded.status !== 'settled' ? `<button onclick="markEmployeeDeductionSettled(${ded.id})" class="btn btn-success btn-sm">✓</button>` : ''}
                    <button onclick="deleteEmployeeDeduction(${ded.id})" class="btn btn-secondary btn-sm text-red-600">🗑️</button>
                  </td>
                </tr>
              `).join('') : `<tr><td colspan="9" class="text-center p-8 text-slate-400">${t('empNoData')}</td></tr>`}
            </tbody>
          </table>
        </div>
      </div>

      <div id="content-disposals" class="tab-content hidden">
        <div class="overflow-x-auto">
          <table class="w-full text-sm">
            <thead class="bg-slate-50 border-b-2">
              <tr><th class="text-left p-2">${t('assetCode')}</th><th class="text-left p-2">${t('assetName')}</th><th class="text-right p-2">${t('assetPurchasePrice')}</th><th class="text-right p-2">${km ? 'តម្លៃបោះបង់ ($)' : 'Disposal ($)'}</th><th class="text-left p-2">${km ? 'វិធីសាស្ត្រ' : 'Method'}</th><th class="text-left p-2">${t('date')}</th><th class="text-left p-2">${t('leaveReason')}</th></tr>
            </thead>
            <tbody>
              ${disposals.length ? disposals.slice().reverse().map(d => `
                <tr class="border-b hover:bg-slate-50">
                  <td class="p-2 font-mono text-xs">${escapeHtml(d.asset_code)}</td>
                  <td class="p-2 font-medium">${escapeHtml(d.asset_name)}</td>
                  <td class="p-2 text-right font-mono-num">$${Number(d.purchase_value || 0).toFixed(2)}</td>
                  <td class="p-2 text-right font-mono-num">$${Number(d.disposal_value || 0).toFixed(2)}</td>
                  <td class="p-2 text-xs">${escapeHtml(d.disposal_method || '-')}</td>
                  <td class="p-2 text-xs">${d.disposal_date || '-'}</td>
                  <td class="p-2 text-xs">${escapeHtml(d.reason || '-')}</td>
                </tr>
              `).join('') : `<tr><td colspan="7" class="text-center p-8 text-slate-400">${t('empNoData')}</td></tr>`}
            </tbody>
          </table>
        </div>
      </div>

      <div id="content-counts" class="tab-content hidden">
        <div class="overflow-x-auto">
          <table class="w-full text-sm">
            <thead class="bg-slate-50 border-b-2">
              <tr><th class="text-left p-2">${t('code')}</th><th class="text-left p-2">${t('name')}</th><th class="text-right p-2">System</th><th class="text-right p-2">Physical</th><th class="text-right p-2">Variance</th><th class="text-left p-2">${t('date')}</th><th class="text-left p-2">${t('leaveReason')}</th></tr>
            </thead>
            <tbody>
              ${counts.length ? counts.slice().reverse().map(c => {
                const v = (Number(c.physical_qty) || 0) - (Number(c.system_qty) || 0);
                return `
                  <tr class="border-b hover:bg-slate-50">
                    <td class="p-2 font-mono text-xs">${escapeHtml(c.item_code)}</td>
                    <td class="p-2 font-medium">${escapeHtml(c.item_name)}</td>
                    <td class="p-2 text-right font-mono-num">${c.system_qty}</td>
                    <td class="p-2 text-right font-mono-num">${c.physical_qty}</td>
                    <td class="p-2 text-right font-bold font-mono-num ${v === 0 ? 'text-green-600' : 'text-red-600'}">${v > 0 ? '+' + v : v}</td>
                    <td class="p-2 text-xs">${c.count_date || '-'}</td>
                    <td class="p-2 text-xs">${escapeHtml(c.reason || '-')}</td>
                  </tr>
                `;
              }).join('') : `<tr><td colspan="7" class="text-center p-8 text-slate-400">${t('empNoData')}</td></tr>`}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  `;
}

function switchIssueTab(tab) {
  document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
  document.getElementById('tab-' + tab).classList.add('active');
  document.querySelectorAll('.tab-content').forEach(c => c.classList.add('hidden'));
  document.getElementById('content-' + tab).classList.remove('hidden');
}

function exportIssueReportExcel() {
  const issues = DB.assetIssues || [];
  if (!issues.length) {
    toast('❌ ' + t('empNoData'), 'error');
    return;
  }

  const headerRow = [
    t('code'), t('assetName'), t('assetCode'), t('employee'), t('department'),
    t('date'), t('status'), t('notes')
  ];

  const lblHolding = currentLang === 'km' ? 'កំពុងកាន់' : 'Holding';
  const lblReturned = currentLang === 'km' ? 'ប្រគល់ត្រឡប់' : 'Returned';

  const dataRows = issues.map(i => [
    i.code || '', i.asset_name || '', i.asset_code || '',
    i.employee_name || '', i.department_name || '',
    i.issue_date || '', i.status === 'active' ? lblHolding : lblReturned,
    i.note || ''
  ]);

  const wsData = [
    [DB.settings.companyName || 'ក្រុមហ៊ុន សុកន ត្រេនស្ព័ត ឯ.ក'],
    [DB.settings.companyNameEn || 'SOKAN TRANSPORT PTE., LTD.'],
    [t('pageAssetIssues')],
    [`${t('total')}: ${issues.length}`],
    [],
    headerRow,
    ...dataRows
  ];
  
  const ws = XLSX.utils.aoa_to_sheet(wsData);
  ws['!cols'] = [{ wch: 12 }, { wch: 25 }, { wch: 12 }, { wch: 20 }, { wch: 25 }, { wch: 12 }, { wch: 15 }, { wch: 25 }];
  ws['!merges'] = [
    { s: { r: 0, c: 0 }, e: { r: 0, c: 7 } },
    { s: { r: 1, c: 0 }, e: { r: 1, c: 7 } },
    { s: { r: 2, c: 0 }, e: { r: 2, c: 7 } },
    { s: { r: 3, c: 0 }, e: { r: 3, c: 7 } }
  ];
  
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Issues');
  XLSX.writeFile(wb, `Issue_Report_${new Date().toISOString().split('T')[0]}.xlsx`);
  toast('📊 Excel Downloaded');
}

// =====================================================
// ✅ ISSUE REPORT - PDF
// =====================================================
function exportIssueReportPDF2() {
  const issues = DB.assetIssues || [];
  const returns = DB.assetReturns || [];
  const transfers = DB.assetTransfers || [];
  
  if (!issues.length && !returns.length && !transfers.length) {
    toast('❌ គ្មានទិន្នន័យ', 'error');
    return;
  }
  
  const printWindow = window.open('', '_blank');
  if (!printWindow) {
    toast('❌ Browser បិទ Popup', 'error');
    return;
  }
  
  const html = `
    <!DOCTYPE html>
    <html lang="km">
    <head>
      <meta charset="UTF-8">
      <title>Issue Report</title>
      <link href="https://fonts.googleapis.com/css2?family=Moul&family=Siemreap&display=swap" rel="stylesheet">
      <style>
        @page { size: A4 landscape; margin: 8mm; }
        * { box-sizing: border-box; }
        body { font-family: 'Siemreap', sans-serif; margin: 0; padding: 15px; color: #1e293b; font-size: 11px; }
        .header { display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 12px; padding-bottom: 10px; border-bottom: 2px solid #1e40af; min-height: 90px; }
        .header-left { display: flex; flex-direction: column; align-items: center; text-align: center; width: 260px; }
        .logo-box { width: 65px; height: 65px; display: flex; align-items: center; justify-content: center; margin-bottom: 5px; }
        .logo-box img { width: 100%; height: 100%; object-fit: contain; }
        .company-info { text-align: center; width: 100%; }
        .company-name-kh { font-family: 'Moul', serif; font-size: 12px; color: #1e40af; line-height: 1.5; white-space: nowrap; }
        .company-name-en { font-family: 'Moul', serif; font-size: 10px; color: #1e40af; margin-top: 3px; white-space: nowrap; }
        .section-title { font-family: 'Moul', serif; font-size: 13px; color: white; padding: 8px 12px; background: #1e40af; border-radius: 4px; margin-bottom: 10px; }
        table { width: 100%; border-collapse: collapse; font-family: 'Siemreap', sans-serif; font-size: 10px; }
        th, td { border: 1px solid #333; padding: 5px 6px; text-align: center; }
        th { background: #f1f5f9; font-family: 'Moul', serif; }
        td.name { text-align: left; padding-left: 6px; }
        .footer { margin-top: 25px; display: flex; justify-content: space-around; font-family: 'Siemreap', sans-serif; font-size: 11px; }
        .signature-box { text-align: center; width: 200px; }
        .signature-line { border-top: 1px solid #333; margin-top: 50px; padding-top: 5px; }
        .no-print { text-align: center; margin-top: 25px; padding-top: 15px; border-top: 1px dashed #cbd5e1; }
        .btn-print { padding: 12px 30px; font-size: 14px; cursor: pointer; background: #1e40af; color: white; border: none; border-radius: 8px; font-family: 'Siemreap', sans-serif; margin: 0 5px; }
        .btn-close { padding: 12px 30px; font-size: 14px; cursor: pointer; background: #64748b; color: white; border: none; border-radius: 8px; font-family: 'Siemreap', sans-serif; margin: 0 5px; }
        @media print { .no-print { display: none; } body { padding: 0; } }
      </style>
    </head>
    <body>
      <div class="header">
        <div class="header-left">
          <div class="logo-box">${DB.settings.companyLogo ? `<img src="${DB.settings.companyLogo}">` : ''}</div>
          <div class="company-info">
            <div class="company-name-kh">${escapeHtml(DB.settings.companyName || 'ក្រុមហ៊ុន សុកន ត្រេនស្ព័ត ឯ.ក')}</div>
            <div class="company-name-en">${escapeHtml(DB.settings.companyNameEn || 'SOKAN TRANSPORT PTE., LTD.')}</div>
          </div>
        </div>
        <div class="header-right">
          <div>ព្រះរាជាណាចក្រកម្ពុជា</div>
          <div>ជាតិ សាសនា ព្រះមហាក្សត្រ</div>
        </div>
      </div>
      
      <div class="title">របាយការណ៍ប្រគល់/ផ្ទេរ/ប្រគល់ត្រឡប់</div>
      <div class="subtitle">Asset Movement Report</div>
      
      ${issues.length ? `
        <div class="section">
          <div class="section-title">📤 ប្រគល់សម្ភារៈ (${issues.length})</div>
          <table>
            <thead>
              <tr>
                <th>កូដ</th><th>សម្ភារៈ</th><th>Asset ID</th><th>បុគ្គលិក</th>
                <th>ផ្នែក</th><th>ថ្ងៃប្រគល់</th><th>ស្ថានភាព</th>
              </tr>
            </thead>
            <tbody>
              ${issues.map(i => `
                <tr>
                  <td>${escapeHtml(i.code)}</td>
                  <td class="name">${escapeHtml(i.asset_name)}</td>
                  <td>${escapeHtml(i.asset_code)}</td>
                  <td class="name">${escapeHtml(i.employee_name)}</td>
                  <td>${escapeHtml(i.department_name || '')}</td>
                  <td>${i.issue_date}</td>
                  <td>${i.status === 'active' ? 'កំពុងកាន់' : 'ប្រគល់ត្រឡប់'}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      ` : ''}
      
      ${transfers.length ? `
        <div class="section">
          <div class="section-title">🔄 ផ្ទេរសម្ភារៈ (${transfers.length})</div>
          <table>
            <thead>
              <tr>
                <th>កូដ</th><th>សម្ភារៈ</th><th>ពី</th><th>ទៅ</th><th>ថ្ងៃផ្ទេរ</th><th>មូលហេតុ</th>
              </tr>
            </thead>
            <tbody>
              ${transfers.map(t => `
                <tr>
                  <td>${escapeHtml(t.code)}</td>
                  <td class="name">${escapeHtml(t.asset_name)}</td>
                  <td class="name">${escapeHtml(t.from_employee_name || 'Warehouse')}</td>
                  <td class="name">${escapeHtml(t.to_employee_name)}</td>
                  <td>${t.transfer_date}</td>
                  <td>${escapeHtml(t.reason || '')}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      ` : ''}
      
      ${returns.length ? `
        <div class="section">
          <div class="section-title">📥 ប្រគល់ត្រឡប់ (${returns.length})</div>
          <table>
            <thead>
              <tr>
                <th>កូដ</th><th>សម្ភារៈ</th><th>ពីបុគ្គលិក</th><th>ថ្ងៃប្រគល់ត្រឡប់</th><th>គ្រឿងខ្វះ</th><th>ការខូចខាត</th>
              </tr>
            </thead>
            <tbody>
              ${returns.map(r => `
                <tr>
                  <td>${escapeHtml(r.code)}</td>
                  <td class="name">${escapeHtml(r.asset_name)}</td>
                  <td class="name">${escapeHtml(r.employee_name || '')}</td>
                  <td>${r.return_date}</td>
                  <td>${escapeHtml(r.missing_parts || '-')}</td>
                  <td>${escapeHtml(r.damage || '-')}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      ` : ''}
      
      <div class="footer">
        <div class="signature-box">
          <div>ហត្ថលេខាអ្នករៀបចំ</div>
          <div class="signature-line"></div>
        </div>
        <div class="signature-box">
          <div>ហត្ថលេខានាយក</div>
          <div class="signature-line"></div>
        </div>
      </div>
      
      <div class="no-print">
        <button onclick="window.print()" class="btn-print">🖨️ បោះពុម្ព / Save as PDF</button>
        <button onclick="window.close()" class="btn-close">✖️ បិទ</button>
      </div>
    </body>
    </html>
  `;
  
  printWindow.document.write(html);
  printWindow.document.close();
  toast('🖨️ ចុច Print ដើម្បី Save as PDF');
}


// =====================================================
// ✅ ASSETS MASTER LIST
// =====================================================
let assetPage = 1;
let assetLimit = 10;

function renderAssets() {
  const allCat = currentLang === 'km' ? '-- គ្រប់ប្រភេទ --' : '-- All Categories --';
  const allStatus = currentLang === 'km' ? '-- គ្រប់ស្ថានភាព --' : '-- All Statuses --';
  const allCond = currentLang === 'km' ? '-- គ្រប់លក្ខខណ្ឌ --' : '-- All Conditions --';

  document.getElementById('pageContent').innerHTML = `
    <div class="card">
      <div class="flex flex-wrap justify-between items-center gap-3 mb-4 pb-4 border-b">
        <div>
          <h3 class="font-bold text-lg">${t('pageAssets')}</h3>
          <p class="text-xs text-slate-500 mt-1">${t('pageAssetsSub')}</p>
        </div>
        <div class="flex gap-2 flex-wrap">
          <button onclick="exportAssetsReportExcel()" class="btn btn-secondary btn-sm">${t('excelBtn')}</button>
          <button onclick="exportAssetsReportPDF2()" class="btn btn-secondary btn-sm">${t('pdfBtn')}</button>
          <button onclick="openAssetForm()" class="btn btn-primary btn-sm">${t('assetAdd')}</button>
        </div>
      </div>

      <div class="grid grid-cols-2 md:grid-cols-5 gap-3 mb-4">
        <div class="text-center p-3 bg-blue-50 rounded-lg">
          <div class="text-xl font-bold text-blue-600">${DB.assets.length}</div>
          <div class="text-xs text-slate-500">${t('total')}</div>
        </div>
        <div class="text-center p-3 bg-green-50 rounded-lg">
          <div class="text-xl font-bold text-green-600">${DB.assets.filter(a => a.status === 'in_use').length}</div>
          <div class="text-xs text-slate-500">${t('stInUse')}</div>
        </div>
        <div class="text-center p-3 bg-cyan-50 rounded-lg">
          <div class="text-xl font-bold text-cyan-600">${DB.assets.filter(a => a.status === 'in_stock').length}</div>
          <div class="text-xs text-slate-500">${t('stInStock')}</div>
        </div>
        <div class="text-center p-3 bg-orange-50 rounded-lg">
          <div class="text-xl font-bold text-orange-600">${DB.assets.filter(a => a.status === 'under_repair').length}</div>
          <div class="text-xs text-slate-500">${t('stMaintenance')}</div>
        </div>
        <div class="text-center p-3 bg-red-50 rounded-lg">
          <div class="text-xl font-bold text-red-600">${DB.assets.filter(a => a.status === 'lost').length}</div>
          <div class="text-xs text-slate-500">${t('stLost')}</div>
        </div>
      </div>

      <div class="flex flex-wrap gap-2 mb-4">
        <input id="assetSearch" oninput="debounceAssetFilter()"
          placeholder="${escapeHtml(t('search'))} Asset ID, Serial..."
          class="input" style="width:280px;">

        <select id="assetCategoryFilter" onchange="assetPage=1;filterAssets()" class="input" style="width:180px;">
          <option value="">${allCat}</option>
          ${[...new Set(DB.assetCategories.map(c => c.group))].map(g =>
            `<option value="${escapeHtml(g)}">${escapeHtml(getCatalogLabel(MASTER_CATALOGS.assetCategoryGroup, g, g))}</option>`
          ).join('')}
        </select>

        <select id="assetStatusFilter" onchange="assetPage=1;filterAssets()" class="input" style="width:150px;">
          <option value="">${allStatus}</option>
          ${DB.assetStatuses.map(s => `<option value="${s.code}">${escapeHtml(locName(s))}</option>`).join('')}
        </select>

        <select id="assetConditionFilter" onchange="assetPage=1;filterAssets()" class="input" style="width:150px;">
          <option value="">${allCond}</option>
          ${DB.assetConditions.map(c => `<option value="${c.code}">${escapeHtml(locName(c))}</option>`).join('')}
        </select>
      </div>

      <div class="overflow-x-auto">
        <table class="w-full text-sm">
          <thead class="bg-slate-50 border-b-2">
            <tr>
              <th class="text-left p-2">${t('assetCode')}</th>
              <th class="text-left p-2">${t('assetName')}</th>
              <th class="text-left p-2">${t('assetCategory')}</th>
              <th class="text-left p-2">${t('assetSerial')}</th>
              <th class="text-left p-2">${t('location')}</th>
              <th class="text-left p-2">${t('assetHolder')}</th>
              <th class="text-center p-2">${t('status')}</th>
              <th class="text-right p-2">${t('actions')}</th>
            </tr>
          </thead>
          <tbody id="assetTableBody"></tbody>
        </table>
      </div>

      <div class="flex justify-between items-center mt-4" id="assetPagination"></div>
    </div>
  `;

  filterAssets();
}

const debounceAssetFilter = debounce(() => { assetPage = 1; filterAssets(); }, 250);

function filterAssets() {
  const q = (document.getElementById('assetSearch')?.value || '').toLowerCase();
  const catGroup = document.getElementById('assetCategoryFilter')?.value || '';
  const status = document.getElementById('assetStatusFilter')?.value || '';
  const condition = document.getElementById('assetConditionFilter')?.value || '';

  const list = DB.assets.filter(a => {
    const matchQ = !q ||
      (a.asset_id || '').toLowerCase().includes(q) ||
      (a.item_name || '').toLowerCase().includes(q) ||
      (a.serial_number || '').toLowerCase().includes(q) ||
      (a.plate_no || '').toLowerCase().includes(q) ||
      (a.chassis_no || '').toLowerCase().includes(q) ||
      (a.engine_no || '').toLowerCase().includes(q) ||
      (a.brand || '').toLowerCase().includes(q) ||
      (a.model || '').toLowerCase().includes(q);

    const matchCat = !catGroup || a.category_group === catGroup;
    const matchStatus = !status || a.status === status;
    const matchCondition = !condition || a.condition === condition;

    return matchQ && matchCat && matchStatus && matchCondition;
  });

  const total = list.length;
  const totalPages = Math.max(1, Math.ceil(total / assetLimit));
  if (assetPage > totalPages) assetPage = totalPages;
  const start = (assetPage - 1) * assetLimit;
  const paginated = list.slice(start, start + assetLimit);

  document.getElementById('assetTableBody').innerHTML = paginated.map(a => {
    const statusObj = DB.assetStatuses.find(s => s.code === a.status) || { name: a.status, color: '#64748b' };
    const catObj = DB.assetCategories.find(c => c.id === a.category_id);
    const locObj = DB.assetLocations.find(l => l.id === a.location_id);

    return `
      <tr class="border-b hover:bg-slate-50">
        <td class="p-2 font-mono text-xs text-blue-600 font-bold">${escapeHtml(a.asset_id || '')}</td>
        <td class="p-2">
          <div class="font-medium cursor-pointer hover:text-blue-600" onclick="viewAsset(${a.id})">
            ${escapeHtml(a.item_name || '')}
          </div>
          <div class="text-xs text-slate-500">${escapeHtml(a.brand || '')} ${escapeHtml(a.model || '')}</div>
        </td>
        <td class="p-2 text-xs">
          <div>${escapeHtml(catObj ? locName(catObj) : (a.category_name || ''))}</div>
          <div class="text-slate-500">${escapeHtml(getCatalogLabel(MASTER_CATALOGS.assetCategoryGroup, a.category_group, a.category_group || ''))}</div>
        </td>
        <td class="p-2 font-mono text-xs">
          ${a.plate_no ? `<div class="inline-block px-1.5 py-0.5 mb-0.5 rounded bg-amber-100 text-amber-800 font-bold text-[11px]">🚛 ${escapeHtml(a.plate_no)}</div>` : ''}
          <div>${escapeHtml(a.serial_number || (a.plate_no ? '' : '-'))}</div>
        </td>
        <td class="p-2 text-xs">${escapeHtml(locObj ? locName(locObj) : (a.location_name || '-'))}</td>
        <td class="p-2 text-xs">${escapeHtml(a.current_holder_name || '-')}</td>
        <td class="p-2 text-center">
          <span class="badge" style="background: ${statusObj.color}20; color: ${statusObj.color}; font-size: 10px;">
            ${escapeHtml(locName(statusObj))}
          </span>
        </td>
        <td class="p-2 text-right whitespace-nowrap">
          <button onclick="viewAsset(${a.id})" class="text-blue-600 hover:bg-blue-50 px-2 py-1 rounded text-xs" title="${escapeHtml(t('view'))}">👁️</button>
          <button onclick="printAssetTagPDF(${a.id})" class="text-indigo-600 hover:bg-indigo-50 px-2 py-1 rounded text-xs" title="QR Tag">🏷️</button>
          <button onclick="openAssetForm(${a.id})" class="text-amber-600 hover:bg-amber-50 px-2 py-1 rounded text-xs" title="${escapeHtml(t('edit'))}">✏️</button>
          <button onclick="deleteAsset(${a.id})" class="text-red-600 hover:bg-red-50 px-2 py-1 rounded text-xs" title="${escapeHtml(t('delete'))}">🗑️</button>
        </td>
      </tr>
    `;
  }).join('') || `<tr><td colspan="8" class="text-center p-8 text-slate-400">${t('empNoData')}</td></tr>`;

  let pag = `<div class="text-sm text-slate-500">${t('empShowing')} ${total ? start+1 : 0}-${Math.min(start+assetLimit, total)} ${t('empOf')} ${total}</div><div class="pagination">`;
  pag += `<button onclick="assetPage=1;filterAssets()" ${assetPage===1?'disabled':''}>«</button>`;
  pag += `<button onclick="assetPage=${assetPage-1};filterAssets()" ${assetPage===1?'disabled':''}>‹</button>`;
  for (let i = 1; i <= totalPages; i++) {
    if (i === 1 || i === totalPages || Math.abs(i - assetPage) <= 1) {
      pag += `<button onclick="assetPage=${i};filterAssets()" class="${assetPage===i?'active':''}">${i}</button>`;
    } else if (i === assetPage - 2 || i === assetPage + 2) {
      pag += `<span>...</span>`;
    }
  }
  pag += `<button onclick="assetPage=${assetPage+1};filterAssets()" ${assetPage===totalPages?'disabled':''}>›</button>`;
  pag += `<button onclick="assetPage=${totalPages};filterAssets()" ${assetPage===totalPages?'disabled':''}>»</button>`;
  pag += '</div>';
  document.getElementById('assetPagination').innerHTML = pag;
}

function openAssetForm(id) {
  const a = id ? DB.assets.find(x => x.id === id) : { files: [] };

  document.getElementById('modalContainer').classList.add('modal-xl');
  document.getElementById('modalContainer').classList.remove('modal-lg', 'modal-md');
  document.getElementById('modalTitle').textContent = id ? `✏️ ${t('edit')}: ${a.item_name}` : t('assetAdd');

  window._tempAssetFiles = a.files ? [...a.files] : [];

  document.getElementById('modalBody').innerHTML = `
    <form id="assetForm" onsubmit="saveAssetForm(event, ${id || 'null'})">
      <h4 class="font-bold text-slate-700 dark:text-slate-300 mb-3 pb-2 border-b border-slate-200 dark:border-slate-700">📋 ${t('empTabBasic')}</h4>
      <div class="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4">
        <div>
          <label class="text-sm font-medium dark:text-slate-300">${t('assetCode')}</label>
          <input class="input bg-slate-100 dark:bg-slate-800" value="${a.asset_id || 'Auto-generated'}" disabled>
        </div>
        <div>
          <label class="text-sm font-medium dark:text-slate-300">${t('assetCategory')} <span class="text-red-500">*</span></label>
          <select id="a_category" class="input" required onchange="updateAssetCategoryInfo()">
            <option value="">${t('selectPrompt')}</option>
            ${(() => {
              const knownGroups = new Set(MASTER_CATALOGS.assetCategoryGroup.map(g => g.code));
              const others = DB.assetCategories.filter(c => !knownGroups.has(c.group));
              const renderOpt = c => `
                <option value="${c.id}" data-code="${c.code}" data-name="${escapeHtml(c.name)}" data-group="${escapeHtml(c.group)}"
                  ${a.category_id === c.id ? 'selected' : ''}>
                  ${c.icon || '📦'} ${escapeHtml(locName(c))}
                </option>`;
              const grouped = MASTER_CATALOGS.assetCategoryGroup.map(g => {
                const items = DB.assetCategories.filter(c => c.group === g.code);
                return items.length ? `<optgroup label="${escapeHtml(locName(g))}">${items.map(renderOpt).join('')}</optgroup>` : '';
              }).join('');
              return grouped + (others.length ? `<optgroup label="ផ្សេងៗ (Other)">${others.map(renderOpt).join('')}</optgroup>` : '');
            })()}
          </select>
        </div>
        <div>
          <label class="text-sm font-medium dark:text-slate-300">${t('assetName')} <span class="text-red-500">*</span></label>
          <input id="a_name" class="input" value="${escapeHtml(a.item_name || '')}" required>
        </div>
      </div>

      <div id="assetCategoryDetailBox" class="mb-4"></div>

      <div id="vehicleSpecsToggleBar" class="flex items-center justify-end mb-3">
        <label class="inline-flex items-center gap-2 text-xs font-semibold text-amber-700 dark:text-amber-300 cursor-pointer">
          <input type="checkbox" id="a_show_vehicle" ${(a.plate_no || a.chassis_no || a.engine_no || a.vehicle_capacity) ? 'checked' : ''} onchange="toggleVehicleSpecsSection()">
          <span>🚛 ${currentLang === 'km' ? 'បញ្ចូលព័ត៌មានរថយន្ត / ស្លាកលេខរថយន្ត (Plate No.)' : 'Include Vehicle / License Plate Info'}</span>
        </label>
      </div>

      <div id="vehicleSpecsSection" class="hidden mb-4 p-4 rounded-xl border-2 border-amber-300 bg-amber-50/70 dark:bg-amber-950/20">
        <h4 class="font-bold text-amber-900 dark:text-amber-200 mb-3 text-sm">🚛 ${currentLang === 'km' ? 'ព័ត៌មានរថយន្ត / ឡានកុងតឺន័រ & ស្លាកលេខរថយន្ត' : 'Vehicle / Container Truck & License Plate Info'}</h4>
        <div class="grid grid-cols-1 md:grid-cols-4 gap-3">
          <div>
            <label class="text-xs font-bold text-amber-900 dark:text-amber-200">${currentLang === 'km' ? 'ស្លាកលេខរថយន្ត (Plate No.)' : 'License Plate No.'}</label>
            <input id="a_plate_no" class="input font-mono font-bold border-amber-300" value="${escapeHtml(a.plate_no || '')}" placeholder="ឧ. ភ្នំពេញ 3A-8899">
          </div>
          <div>
            <label class="text-xs font-medium dark:text-slate-300">${currentLang === 'km' ? 'លេខតួ / សាក់ស៊ី (Chassis)' : 'Chassis / VIN No.'}</label>
            <input id="a_chassis_no" class="input font-mono" value="${escapeHtml(a.chassis_no || '')}" placeholder="VIN / Chassis...">
          </div>
          <div>
            <label class="text-xs font-medium dark:text-slate-300">${currentLang === 'km' ? 'លេខម៉ាស៊ីន (Engine No.)' : 'Engine No.'}</label>
            <input id="a_engine_no" class="input font-mono" value="${escapeHtml(a.engine_no || '')}" placeholder="Engine No...">
          </div>
          <div>
            <label class="text-xs font-medium dark:text-slate-300">${currentLang === 'km' ? 'ទំហំ / ទម្ងន់ផ្ទុក (Capacity)' : 'Capacity / Size'}</label>
            <input id="a_capacity" class="input" value="${escapeHtml(a.vehicle_capacity || '')}" placeholder="ឧ. 40FT / 25T">
          </div>
        </div>
      </div>

      <h4 class="font-bold text-slate-700 dark:text-slate-300 mb-3 pb-2 border-b border-slate-200 dark:border-slate-700">🔧 ${t('assetBrandModel')}</h4>
      <div class="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4">
        <div>
          <label class="text-sm font-medium dark:text-slate-300">Brand</label>
          <input id="a_brand" class="input" value="${escapeHtml(a.brand || '')}">
        </div>
        <div>
          <label class="text-sm font-medium dark:text-slate-300">Model</label>
          <input id="a_model" class="input" value="${escapeHtml(a.model || '')}">
        </div>
        <div>
          <label class="text-sm font-medium dark:text-slate-300">${t('assetSerial')}</label>
          <input id="a_serial" class="input" value="${escapeHtml(a.serial_number || '')}">
        </div>
      </div>

      <h4 class="font-bold text-slate-700 dark:text-slate-300 mb-3 pb-2 border-b border-slate-200 dark:border-slate-700">💰 ${t('assetPurchaseDate')}</h4>
      <div class="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4">
        <div>
          <label class="text-sm font-medium dark:text-slate-300">${t('assetPurchaseDate')}</label>
          <input id="a_purchase_date" type="date" class="input" value="${a.purchase_date || new Date().toISOString().split('T')[0]}">
        </div>
        <div>
          <label class="text-sm font-medium dark:text-slate-300">${t('assetPurchasePrice')} ($)</label>
          <input id="a_price" type="number" step="0.01" class="input" value="${a.purchase_price || 0}">
        </div>
        <div>
          <label class="text-sm font-medium dark:text-slate-300">${t('assetWarranty')}</label>
          <input id="a_warranty" type="date" class="input" value="${a.warranty_expiry || ''}">
        </div>
      </div>

      <h4 class="font-bold text-slate-700 dark:text-slate-300 mb-3 pb-2 border-b border-slate-200 dark:border-slate-700">📍 ${t('status')} & ${t('location')}</h4>
      <div class="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4">
        <div>
          <label class="text-sm font-medium dark:text-slate-300">${t('status')}</label>
          <select id="a_status" class="input">
            ${DB.assetStatuses.map(s => `<option value="${s.code}" ${a.status === s.code ? 'selected' : ''}>${escapeHtml(locName(s))}</option>`).join('')}
          </select>
        </div>
        <div>
          <label class="text-sm font-medium dark:text-slate-300">${t('assetCondition')}</label>
          <select id="a_condition" class="input">
            ${DB.assetConditions.map(c => `<option value="${c.code}" ${a.condition === c.code ? 'selected' : ''}>${escapeHtml(locName(c))}</option>`).join('')}
          </select>
        </div>
        <div>
          <label class="text-sm font-medium dark:text-slate-300">${t('location')}</label>
          <select id="a_location" class="input">
            <option value="">${t('selectPrompt')}</option>
            ${DB.assetLocations.map(l => `<option value="${l.id}" ${a.location_id === l.id ? 'selected' : ''}>${escapeHtml(locName(l))}</option>`).join('')}
          </select>
        </div>
      </div>

      <div class="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
        <div>
          <label class="text-sm font-medium dark:text-slate-300">${t('assetHolder')}</label>
          <select id="a_holder" class="input">
            <option value="">${t('none')}</option>
            ${DB.employees.filter(e => e.status === 'active').map(e => `<option value="${e.id}" ${a.current_holder_id === e.id ? 'selected' : ''}>${escapeHtml(e.full_name)} (${escapeHtml(e.employee_id || e.code)})</option>`).join('')}
          </select>
        </div>
        <div>
          <label class="text-sm font-medium dark:text-slate-300">${t('remarks')}</label>
          <input id="a_remark" class="input" value="${escapeHtml(a.remark || '')}">
        </div>
      </div>

      <h4 class="font-bold text-slate-700 dark:text-slate-300 mb-3 pb-2 border-b border-slate-200 dark:border-slate-700">🖼️ ${t('empTabDocs')}</h4>
      <div class="mb-4">
        <div class="asset-upload-zone"
          onclick="document.getElementById('assetFileInput').click()"
          ondragover="event.preventDefault(); this.classList.add('dragover')"
          ondragleave="this.classList.remove('dragover')"
          ondrop="handleAssetFileDrop(event)">
          <input type="file" id="assetFileInput" multiple class="hidden"
            accept="image/*,.pdf,.doc,.docx"
            onchange="handleAssetFileUpload(this)">
          <div class="text-4xl mb-2 text-slate-400">📤</div>
          <p class="text-sm font-medium dark:text-slate-300">${t('upload')}</p>
          <p class="text-xs text-slate-500 mt-1">Image, PDF, Word (Max 5MB)</p>
        </div>

        <div id="assetFileList" class="mt-3 grid grid-cols-1 md:grid-cols-2 gap-2"></div>
      </div>

      <div class="flex justify-end gap-2 mt-6 pt-4 border-t border-slate-200 dark:border-slate-700">
        <button type="button" onclick="closeModal()" class="btn btn-secondary">${t('cancel')}</button>
        <button type="submit" class="btn btn-primary">💾 ${t('save')}</button>
      </div>
    </form>
  `;
  openModal();
  renderAssetFiles();
  updateAssetCategoryInfo();
}

// =====================================================
// ✅ មុខងារ Upload ឯកសារសម្រាប់ Asset
// =====================================================
function handleAssetFileUpload(input) {
  const files = Array.from(input.files);
  if (!files.length) return;
  
  files.forEach(file => {
    if (file.size > 5 * 1024 * 1024) {
      toast(`❌ ${file.name} ធំពេក (Max 5MB)`, 'error');
      return;
    }
    
    const reader = new FileReader();
    reader.onload = (e) => {
      window._tempAssetFiles.push({
        id: Date.now() + Math.random(),
        name: file.name,
        size: (file.size / 1024).toFixed(1) + ' KB',
        type: file.type,
        isImage: file.type.startsWith('image/'),
        isPDF: file.type === 'application/pdf',
        data: e.target.result, // Base64 URL
        uploaded_at: new Date().toISOString()
      });
      renderAssetFiles();
      toast(`✅ ${file.name}`);
    };
    reader.readAsDataURL(file);
  });
  
  input.value = '';
}

function handleAssetFileDrop(event) {
  event.preventDefault();
  event.currentTarget.classList.remove('dragover');
  const files = event.dataTransfer.files;
  if (!files.length) return;
  
  const dt = new DataTransfer();
  Array.from(files).forEach(f => dt.items.add(f));
  
  const input = document.createElement('input');
  input.type = 'file';
  input.files = dt.files;
  handleAssetFileUpload(input);
}

function renderAssetFiles() {
  const list = document.getElementById('assetFileList');
  if (!list) return;
  
  if (!window._tempAssetFiles || window._tempAssetFiles.length === 0) {
    list.innerHTML = '<p class="text-xs text-slate-400 text-center py-2 col-span-2">មិនមានឯកសារ</p>';
    return;
  }
  
  list.innerHTML = window._tempAssetFiles.map((f, i) => {
    let icon = '📄';
    if (f.isImage) icon = '🖼️';
    else if (f.isPDF) icon = '📕';
    else if (f.type.includes('word')) icon = '📘';
    
    return `
      <div class="flex items-center gap-3 p-2 border border-slate-200 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800">
        ${f.isImage 
          ? `<img src="${f.data}" class="w-10 h-10 rounded object-cover border border-slate-200 dark:border-slate-600">`
          : `<div class="w-10 h-10 flex items-center justify-center text-xl bg-slate-100 dark:bg-slate-700 rounded">${icon}</div>`
        }
        <div class="flex-1 min-w-0">
          <div class="text-xs font-medium truncate dark:text-slate-200">${escapeHtml(f.name)}</div>
          <div class="text-[10px] text-slate-500">${f.size}</div>
        </div>
        <div class="flex gap-1">
          <button type="button" onclick="previewAssetFile(${i})" class="text-blue-500 hover:bg-blue-50 dark:hover:bg-slate-700 p-1 rounded">👁️</button>
          <button type="button" onclick="removeAssetFile(${i})" class="text-red-500 hover:bg-red-50 dark:hover:bg-slate-700 p-1 rounded">🗑️</button>
        </div>
      </div>
    `;
  }).join('');
}

function previewAssetFile(index) {
  const f = window._tempAssetFiles[index];
  if (!f) return;
  
  const w = window.open('', '_blank');
  if (f.isImage) {
    w.document.write(`<html><body style="margin:0;background:#1e293b;display:flex;align-items:center;justify-content:center;height:100vh;"><img src="${f.data}" style="max-width:100%;max-height:100vh;"></body></html>`);
  } else if (f.isPDF) {
    w.document.write(`<html><body style="margin:0;background:#1e293b;"><iframe src="${f.data}" style="width:100%;height:100vh;border:none;"></iframe></body></html>`);
  } else {
    w.close();
    const a = document.createElement('a');
    a.href = f.data;
    a.download = f.name;
    a.click();
  }
}

function removeAssetFile(index) {
  if (!confirm('លុបឯកសារនេះ?')) return;
  window._tempAssetFiles.splice(index, 1);
  renderAssetFiles();
}

const ASSET_GROUP_SPECS_GUIDE = {
  'IT Equipment': { warrantyMonths: 24, recLocCode: 'WH-B', avgEstimate: 650, specsKm: 'Serial Number / MAC Address / CPU-RAM-SSD / Adapter សាកភ្លើង', specsEn: 'Serial No., Specs (CPU/RAM/SSD), Original Charger', inspectionKm: 'ពិនិត្យអេក្រង់ រន្ធសាក ថ្ម និងបញ្ជូលលេខ Serial ត្រឹមត្រូវ', inspectionEn: 'Inspect screen, ports, battery health & verify Serial No.' },
  'Office Equipment': { warrantyMonths: 12, recLocCode: 'HQ', avgEstimate: 180, specsKm: 'សម្ភារៈ/ពណ៌/ទំហំ និងគ្រឿងបន្លាស់សំខាន់ៗ', specsEn: 'Material, Dimensions, Lock Keys / Remote Control', inspectionKm: 'ត្រួតពិនិត្យសោរ កង់ និងស្ថានភាពគ្រឿងផ្គុំ', inspectionEn: 'Check locks, joints, stability and accessories' },
  'Communication': { warrantyMonths: 12, recLocCode: 'HQ-OPS', avgEstimate: 220, specsKm: 'IMEI / លេខស៊ីមកាត / កម្រិតសេវា និងដុំសាក', specsEn: 'IMEI / SIM Number / Signal & Charger', inspectionKm: 'សាកល្បងសំឡេង ការហៅចេញ-ចូល និងប្រព័ន្ធ GPS', inspectionEn: 'Test audio, call signal and battery life' },
  'Truck & Tractor Head': { warrantyMonths: 24, recLocCode: 'HQ-LOG', avgEstimate: 45000, specsKm: 'លេខតួ (VIN) / លេខម៉ាស៊ីន / ស្លាកលេខ / ប័ណ្ណបើកបរ & កម្រិតប្រេង', specsEn: 'Chassis/VIN No., Engine No., Plate No., Registration', inspectionKm: 'ត្រួតពិនិត្យសំបកកង់ ហ្វ្រាំង ប្រព័ន្ធភ្លើង និងឯកសារច្បាប់', inspectionEn: 'Verify tires, brakes, lights and vehicle registration' },
  'Trailer & Chassis': { warrantyMonths: 24, recLocCode: 'HQ-LOG', avgEstimate: 12000, specsKm: 'ប្រវែង (20FT/40FT) / លេខតួ / Twist Lock & អ័ក្សកង់', specsEn: 'Length (20FT/40FT), Chassis No., Twist Locks & Axles', inspectionKm: 'ពិនិត្យជើងទម្រ Landing Gear ខ្សែភ្លើង និងហ្វ្រាំងខ្យល់', inspectionEn: 'Check landing gear, twist locks and air brake lines' },
  'Heavy Equipment': { warrantyMonths: 24, recLocCode: 'HQ-LOG', avgEstimate: 35000, specsKm: 'សមត្ថភាពលើក (Ton) / ម៉ោងដំណើរការ / ប្រព័ន្ធធារាសាស្ត្រ', specsEn: 'Lifting Capacity (Tons), Engine Hours, Hydraulics', inspectionKm: 'ពិនិត្យកម្រិតប្រេងធារាសាស្ត្រ និងសុវត្ថិភាពប្រតិបត្តិការ', inspectionEn: 'Inspect hydraulic pressure lines & safety alarms' },
  'Vehicle/Operation': { warrantyMonths: 12, recLocCode: 'WH-F', avgEstimate: 150, specsKm: 'ទំហំ / វ៉ុល / ម៉ូដែលរថយន្តដែលត្រូវគ្នា', specsEn: 'Size / Voltage / Compatible Vehicle Model', inspectionKm: 'ផ្ទៀងផ្ទាត់ថ្ងៃផលិត និងការធានាប្តូរថ្មី', inspectionEn: 'Check manufacture date & replacement warranty' },
  'Maintenance & Workshop': { warrantyMonths: 12, recLocCode: 'WH-F', avgEstimate: 280, specsKm: 'កម្លាំងម៉ូទ័រ (W/V) / សំណុំគ្រឿងបន្លាស់', specsEn: 'Power Rating (W/V), Kit Completeness', inspectionKm: 'សាកល្បងដំណើរការម៉ាស៊ីន និងប្រព័ន្ធការពារភ្លើងឆក់', inspectionEn: 'Test tool power and safety insulation' },
  'Spare Parts & Consumables': { warrantyMonths: 6, recLocCode: 'WH-F', avgEstimate: 45, specsKm: 'Part Number / ម៉ាករថយន្តដែលប្រើបាន', specsEn: 'OEM Part Number / Vehicle Compatibility', inspectionKm: 'ពិនិត្យលេខកូដគ្រឿងបន្លាស់ និងការវេចខ្ចប់', inspectionEn: 'Verify OEM part code & packaging seal' },
  'Safety/Uniform': { warrantyMonths: 6, recLocCode: 'WH-D', avgEstimate: 30, specsKm: 'ទំហំ (S/M/L/XL ឬលេខស្បែកជើង) និងស្តង់ដារការពារ', specsEn: 'Size & Safety Compliance Standard', inspectionKm: 'ពិនិត្យថ្ងៃផុតកំណត់ (មួក/បំពង់ពន្លត់អគ្គិភ័យ)', inspectionEn: 'Check expiry / pressure gauge (helmet & extinguisher)' },
  'Warehouse Equipment': { warrantyMonths: 12, recLocCode: 'WH', avgEstimate: 320, specsKm: 'ទម្ងន់ផ្ទុកអតិបរមា (Kg/Ton) / ទំហំ', specsEn: 'Max Load Capacity (Kg/Ton), Dimensions', inspectionKm: 'ពិនិត្យប្រព័ន្ធធារាសាស្ត្រ និងកង់រទេះ', inspectionEn: 'Inspect hydraulic pump, rollers and forks' },
  'Facilities': { warrantyMonths: 12, recLocCode: 'WH-E', avgEstimate: 400, specsKm: 'អានុភាពអគ្គិសនី / កម្លាំងម៉ាស៊ីន និងទីតាំងដំឡើង', specsEn: 'Electrical Capacity / Installation Zone', inspectionKm: 'ពិនិត្យកុងតាក់ភ្លើង និងការថែទាំតាមកាលវិភាគ', inspectionEn: 'Check breaker load and maintenance cycle' }
};

function isVehicleAssetCategory(cat) {
  if (!cat) return false;
  const g = (cat.group || '').toLowerCase();
  if (g === 'truck & tractor head' || g === 'trailer & chassis' || g === 'heavy equipment' || g === 'vehicle/operation') return true;
  const txt = `${cat.code || ''} ${cat.name || ''} ${cat.name_km || ''} ${cat.name_en || ''}`.toLowerCase();
  return /truck|tractor|trailer|container|forklift|crane|loader|vehicle|car|bus|pickup|ឡាន|រថយន្ត|កុងតឺន័រ|រ៉ឺម៉ក|ស្ទូច/.test(txt);
}

function toggleVehicleSpecsSection(forceShow) {
  const sec = document.getElementById('vehicleSpecsSection');
  const chk = document.getElementById('a_show_vehicle');
  if (!sec) return;
  const hasVal = ['a_plate_no', 'a_chassis_no', 'a_engine_no', 'a_capacity'].some(id => (document.getElementById(id)?.value || '').trim());
  const shouldShow = !!forceShow || !!chk?.checked || hasVal;
  sec.classList.toggle('hidden', !shouldShow);
  if (forceShow && chk) chk.checked = true;
}

function updateAssetCategoryInfo() {
  const box = document.getElementById('assetCategoryDetailBox');
  const sel = document.getElementById('a_category');
  if (!box || !sel) return;
  const catId = +sel.value;
  const km = currentLang === 'km';
  if (!catId) {
    box.innerHTML = `<div class="p-3 rounded-xl border border-dashed border-slate-300 bg-slate-50 text-xs text-slate-500 flex items-center gap-2"><span>💡</span><span>${km ? 'សូមជ្រើសរើសប្រភេទសម្ភារៈ ដើម្បីមើលព័ត៌មានលម្អិត តម្លៃមធ្យម ស្តុកបច្ចុប្បន្ន និងការណែនាំភ្លាមៗ។' : 'Select an asset category to instantly view live inventory stats, pricing, and specs guide.'}</span></div>`;
    toggleVehicleSpecsSection(false);
    return;
  }
  const cat = DB.assetCategories.find(c => c.id === catId);
  if (!cat) { box.innerHTML = ''; toggleVehicleSpecsSection(false); return; }
  toggleVehicleSpecsSection(isVehicleAssetCategory(cat));

  const matchingAssets = (DB.assets || []).filter(a => a.category_id === catId || a.item_code === cat.code);
  const inUseCount = matchingAssets.filter(a => a.status === 'in_use').length;
  const inStockCount = matchingAssets.filter(a => a.status === 'in_stock').length;
  const repairCount = matchingAssets.filter(a => a.status === 'under_repair' || a.status === 'damaged').length;
  const prices = matchingAssets.map(a => Number(a.purchase_price) || 0).filter(p => p > 0);
  const avgPrice = prices.length ? (prices.reduce((s, p) => s + p, 0) / prices.length) : 0;
  const lastPrice = prices.length ? prices[prices.length - 1] : 0;
  const recentModels = [...new Set(matchingAssets.map(a => [a.brand, a.model].filter(Boolean).join(' ')).filter(Boolean))].slice(0, 4);

  const guide = ASSET_GROUP_SPECS_GUIDE[cat.group] || ASSET_GROUP_SPECS_GUIDE['Office Equipment'];
  const recLoc = DB.assetLocations.find(l => l.code === guide.recLocCode) || DB.assetLocations[0];
  const groupLabel = getCatalogLabel(MASTER_CATALOGS.assetCategoryGroup, cat.group, cat.group || '');

  box.innerHTML = `
    <div class="asset-insight-box">
      <div class="flex flex-wrap items-start justify-between gap-3 mb-3">
        <div class="flex items-center gap-3">
          <div class="w-11 h-11 rounded-xl bg-blue-600 text-white flex items-center justify-center text-2xl shrink-0">${cat.icon || '📦'}</div>
          <div>
            <div class="flex items-center gap-2 flex-wrap">
              <span class="font-bold text-sm text-slate-900">${escapeHtml(locName(cat))}</span>
              <span class="badge badge-blue font-mono">${escapeHtml(cat.code)}</span>
              <span class="badge badge-gray">${escapeHtml(groupLabel)}</span>
            </div>
            <p class="text-xs text-slate-600 mt-0.5">${km ? guide.specsKm : guide.specsEn}</p>
          </div>
        </div>
        <button type="button" onclick="autoFillAssetFromCategory(${cat.id})" class="btn btn-primary btn-sm">✨ ${km ? 'បំពេញទិន្នន័យណែនាំ' : 'Auto-Fill Specs'}</button>
      </div>

      <div class="grid grid-cols-2 md:grid-cols-4 gap-2.5 text-xs mb-2.5">
        <div class="p-2.5 rounded-lg bg-white border border-slate-200">
          <div class="text-slate-500">${km ? 'ចំនួនសម្ភារៈប្រភេទនេះ' : 'Existing Units'}</div>
          <div class="font-bold text-sm mt-0.5 text-slate-900">${matchingAssets.length} <span class="text-[11px] font-normal text-slate-500">(${inStockCount} ${km ? 'ស្តុក' : 'stock'} / ${inUseCount} ${km ? 'ប្រើ' : 'use'}${repairCount ? ` / ${repairCount} 🔧` : ''})</span></div>
        </div>
        <div class="p-2.5 rounded-lg bg-white border border-slate-200">
          <div class="text-slate-500">${km ? 'តម្លៃទិញមធ្យម / ចុងក្រោយ' : 'Avg / Last Price'}</div>
          <div class="font-bold text-sm mt-0.5 text-emerald-700 font-mono-num">${prices.length ? `$${avgPrice.toFixed(0)} / $${lastPrice.toFixed(0)}` : `~$${guide.avgEstimate}`}</div>
        </div>
        <div class="p-2.5 rounded-lg bg-white border border-slate-200">
          <div class="text-slate-500">${km ? 'ទីតាំងរក្សាទុកណែនាំ' : 'Recommended Location'}</div>
          <div class="font-bold text-xs mt-1 text-blue-700 truncate">${escapeHtml(recLoc ? locName(recLoc) : guide.recLocCode)}</div>
        </div>
        <div class="p-2.5 rounded-lg bg-white border border-slate-200">
          <div class="text-slate-500">${km ? 'ការធានាស្តង់ដារ' : 'Standard Warranty'}</div>
          <div class="font-bold text-sm mt-0.5 text-purple-700">${guide.warrantyMonths} ${km ? 'ខែ' : 'Months'}</div>
        </div>
      </div>

      <div class="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-600 pt-2 border-t border-blue-200/70">
        <div>🔍 <b>${km ? 'ការត្រួតពិនិត្យ' : 'Inspection'}:</b> ${escapeHtml(km ? guide.inspectionKm : guide.inspectionEn)}</div>
        ${recentModels.length ? `<div>🏷️ <b>${km ? 'ម៉ូដែលធ្លាប់ទិញ' : 'Recent Models'}:</b> ${recentModels.map(m => `<span class="badge badge-gray">${escapeHtml(m)}</span>`).join(' ')}</div>` : ''}
      </div>
    </div>
  `;
}

function autoFillAssetFromCategory(catId) {
  const cat = DB.assetCategories.find(c => c.id === catId);
  if (!cat) return;
  const guide = ASSET_GROUP_SPECS_GUIDE[cat.group] || ASSET_GROUP_SPECS_GUIDE['Office Equipment'];
  const nameEl = document.getElementById('a_name');
  const priceEl = document.getElementById('a_price');
  const locEl = document.getElementById('a_location');
  const warEl = document.getElementById('a_warranty');
  const purEl = document.getElementById('a_purchase_date');
  const remEl = document.getElementById('a_remark');

  if (nameEl && !nameEl.value.trim()) nameEl.value = cat.name || locName(cat);
  const matching = (DB.assets || []).filter(a => a.category_id === catId && (Number(a.purchase_price) || 0) > 0);
  const suggestedPrice = matching.length
    ? Math.round(matching.reduce((s, a) => s + Number(a.purchase_price), 0) / matching.length)
    : guide.avgEstimate;
  if (priceEl && (!priceEl.value || Number(priceEl.value) === 0)) priceEl.value = suggestedPrice;

  const recLoc = DB.assetLocations.find(l => l.code === guide.recLocCode);
  if (locEl && !locEl.value && recLoc) locEl.value = recLoc.id;

  const baseDate = purEl?.value ? new Date(purEl.value) : new Date();
  if (warEl && !warEl.value && !isNaN(baseDate.getTime())) {
    const wDate = new Date(baseDate);
    wDate.setMonth(wDate.getMonth() + (guide.warrantyMonths || 12));
    warEl.value = wDate.toISOString().split('T')[0];
  }
  if (remEl && !remEl.value.trim()) {
    remEl.value = currentLang === 'km' ? guide.specsKm : guide.specsEn;
  }
  toast('✅ ' + (currentLang === 'km' ? 'បានបំពេញទិន្នន័យណែនាំរួចរាល់!' : 'Recommended details auto-filled!'));
}
// ✅ Save Asset
function saveAssetForm(e, id) {
  e.preventDefault();

  const categoryId = +document.getElementById('a_category').value;
  const category = DB.assetCategories.find(c => c.id === categoryId);

  const name = document.getElementById('a_name').value.trim();
  if (!name) {
    toast('❌ ' + t('fillRequired'), 'error');
    return;
  }

  const locationId = +document.getElementById('a_location').value || null;
  const location = locationId ? DB.assetLocations.find(l => l.id === locationId) : null;

  const holderId = +document.getElementById('a_holder').value || null;
  const holder = holderId ? DB.employees.find(e => e.id === holderId) : null;

  const data = {
    item_code: category?.code || '',
    item_name: name,
    category_id: categoryId || null,
    category_name: category ? locName(category) : '',
    category_group: category?.group || '',
    brand: document.getElementById('a_brand').value.trim() || '',
    model: document.getElementById('a_model').value.trim() || '',
    serial_number: document.getElementById('a_serial').value.trim() || '',
    plate_no: document.getElementById('a_plate_no')?.value.trim() || '',
    chassis_no: document.getElementById('a_chassis_no')?.value.trim() || '',
    engine_no: document.getElementById('a_engine_no')?.value.trim() || '',
    vehicle_capacity: document.getElementById('a_capacity')?.value.trim() || '',
    purchase_date: document.getElementById('a_purchase_date').value || '',
    purchase_price: +document.getElementById('a_price').value || 0,
    warranty_expiry: document.getElementById('a_warranty').value || '',
    condition: document.getElementById('a_condition').value || 'good',
    status: document.getElementById('a_status').value || 'in_stock',
    location_id: locationId || null,
    location_name: location ? locName(location) : '',
    current_holder_id: holderId || null,
    current_holder_name: holder?.full_name || '',
    remark: document.getElementById('a_remark').value.trim() || '',
    files: window._tempAssetFiles || []
  };

  if (id) {
    const existing = DB.assets.find(a => a.id === id);
    Object.assign(existing, data);
    existing.updated_at = new Date().toISOString();

    DB.assetHistory.push({
      id: DB.assetHistory.length + 1,
      asset_id: id,
      action: 'updated',
      description: 'Asset updated',
      user_id: currentUser.id,
      created_at: new Date().toISOString()
    });

    logAudit(currentUser.id, 'UPDATE_ASSET', 'asset', id, `Updated ${data.item_name}`);
    toast('✅ ' + t('updatedMsg'));
  } else {
    const newId = DB.nextId.asset++;
    data.id = newId;
    data.asset_id = 'AST-' + String(newId).padStart(5, '0');
    data.created_at = new Date().toISOString();
    data.created_by = currentUser.id;
    DB.assets.push(data);

    DB.assetHistory.push({
      id: DB.assetHistory.length + 1,
      asset_id: newId,
      action: 'created',
      description: 'Asset created',
      user_id: currentUser.id,
      created_at: new Date().toISOString()
    });

    logAudit(currentUser.id, 'CREATE_ASSET', 'asset', newId, `Created ${data.item_name}`);
    toast('✅ ' + t('addedMsg'));
  }

  saveDB();
  closeModal();
  renderAssets();
}

function viewAsset(id) {
  const a = DB.assets.find(x => x.id === id);
  if (!a) return;

  const statusObj = DB.assetStatuses.find(s => s.code === a.status) || { name: a.status, color: '#64748b' };
  const condObj = DB.assetConditions.find(c => c.code === a.condition) || { name: a.condition, color: '#64748b' };
  const catObj = DB.assetCategories.find(c => c.id === a.category_id);
  const locObj = DB.assetLocations.find(l => l.id === a.location_id);

  const history = DB.assetHistory.filter(h => h.asset_id === id).reverse();

  document.getElementById('modalContainer').classList.add('modal-lg');
  document.getElementById('modalContainer').classList.remove('modal-xl', 'modal-md');
  document.getElementById('modalTitle').textContent = `💼 ${a.item_name}`;

  document.getElementById('modalBody').innerHTML = `
    <div class="p-4 bg-gradient-to-br from-blue-50 to-indigo-50 rounded-lg mb-4">
      <div class="flex items-start gap-4">
        <div class="w-16 h-16 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-lg flex items-center justify-center text-white text-3xl">
          💼
        </div>
        <div class="flex-1">
          <h2 class="text-xl font-bold">${escapeHtml(a.item_name)}</h2>
          <p class="text-sm text-blue-600 font-mono font-bold">${escapeHtml(a.asset_id)}</p>
          <div class="flex gap-2 mt-2 flex-wrap">
            <span class="badge" style="background: ${statusObj.color}20; color: ${statusObj.color};">${escapeHtml(locName(statusObj))}</span>
            <span class="badge" style="background: ${condObj.color}20; color: ${condObj.color};">${escapeHtml(locName(condObj))}</span>
            <span class="badge badge-blue">${escapeHtml(getCatalogLabel(MASTER_CATALOGS.assetCategoryGroup, a.category_group, a.category_group || ''))}</span>
          </div>
        </div>
      </div>
    </div>

    <div class="grid grid-cols-2 gap-4 mb-4">
      <div class="p-3 border rounded-lg">
        <h4 class="font-bold text-sm mb-2 text-blue-600">📋 ${t('empTabBasic')}</h4>
        <div class="space-y-1 text-xs">
          <div class="flex justify-between"><span class="text-slate-500">${t('assetCategory')}:</span><span class="font-medium">${escapeHtml(catObj ? locName(catObj) : (a.category_name || '-'))}</span></div>
          <div class="flex justify-between"><span class="text-slate-500">Brand:</span><span class="font-medium">${escapeHtml(a.brand || '-')}</span></div>
          <div class="flex justify-between"><span class="text-slate-500">Model:</span><span class="font-medium">${escapeHtml(a.model || '-')}</span></div>
          <div class="flex justify-between"><span class="text-slate-500">${t('assetSerial')}:</span><span class="font-mono font-medium">${escapeHtml(a.serial_number || '-')}</span></div>
          ${a.plate_no ? `<div class="flex justify-between"><span class="text-amber-700 font-semibold">🚛 ស្លាកលេខរថយន្ត:</span><span class="font-mono font-bold text-amber-800">${escapeHtml(a.plate_no)}</span></div>` : ''}
          ${a.chassis_no ? `<div class="flex justify-between"><span class="text-slate-500">លេខតួ (Chassis):</span><span class="font-mono font-medium">${escapeHtml(a.chassis_no)}</span></div>` : ''}
          ${a.engine_no ? `<div class="flex justify-between"><span class="text-slate-500">លេខម៉ាស៊ីន:</span><span class="font-mono font-medium">${escapeHtml(a.engine_no)}</span></div>` : ''}
          ${a.vehicle_capacity ? `<div class="flex justify-between"><span class="text-slate-500">ទម្ងន់/ទំហំផ្ទុក:</span><span class="font-medium">${escapeHtml(a.vehicle_capacity)}</span></div>` : ''}
        </div>
      </div>

      <div class="p-3 border rounded-lg">
        <h4 class="font-bold text-sm mb-2 text-green-600">💰 ${t('assetPurchaseDate')}</h4>
        <div class="space-y-1 text-xs">
          <div class="flex justify-between"><span class="text-slate-500">${t('assetPurchaseDate')}:</span><span class="font-medium">${a.purchase_date || '-'}</span></div>
          <div class="flex justify-between"><span class="text-slate-500">${t('assetPurchasePrice')}:</span><span class="font-medium text-green-600">$${(a.purchase_price || 0).toFixed(2)}</span></div>
          <div class="flex justify-between"><span class="text-slate-500">${t('assetWarranty')}:</span><span class="font-medium">${a.warranty_expiry || '-'}</span></div>
        </div>
      </div>

      <div class="p-3 border rounded-lg">
        <h4 class="font-bold text-sm mb-2 text-purple-600">📍 ${t('location')} & ${t('assetHolder')}</h4>
        <div class="space-y-1 text-xs">
          <div class="flex justify-between"><span class="text-slate-500">${t('location')}:</span><span class="font-medium">${escapeHtml(locObj ? locName(locObj) : (a.location_name || '-'))}</span></div>
          <div class="flex justify-between"><span class="text-slate-500">${t('assetHolder')}:</span><span class="font-medium">${escapeHtml(a.current_holder_name || '-')}</span></div>
        </div>
      </div>

      <div class="p-3 border rounded-lg">
        <h4 class="font-bold text-sm mb-2 text-orange-600">📝 ${t('remarks')}</h4>
        <div class="text-xs text-slate-600">
          ${escapeHtml(a.remark || t('none'))}
        </div>
      </div>
    </div>
    ${a.files && a.files.length > 0 ? `
      <div class="mt-4">
        <h4 class="font-bold text-sm mb-3">🖼️ ${t('empTabDocs')} (${a.files.length})</h4>
        <div class="grid grid-cols-2 md:grid-cols-4 gap-2">
          ${a.files.map(f => `
            <div class="border rounded-lg p-2 text-center hover:bg-slate-50 dark:hover:bg-slate-700 cursor-pointer" onclick="previewAssetFileById(${a.id}, '${f.id}')">
              ${f.isImage
                ? `<img src="${f.data}" class="w-full h-20 object-cover rounded mb-2">`
                : `<div class="text-3xl mb-2">${f.isPDF ? '📕' : '📄'}</div>`
              }
              <div class="text-xs truncate">${escapeHtml(f.name)}</div>
            </div>
          `).join('')}
        </div>
      </div>
    ` : ''}
    <div class="border rounded-lg p-3">
      <h4 class="font-bold text-sm mb-3">📜 ${t('assetHistory')} (${history.length})</h4>
      <div class="space-y-2 max-h-48 overflow-y-auto">
        ${history.length ? history.map(h => `
          <div class="flex items-start gap-2 p-2 bg-slate-50 rounded text-xs">
            <div class="text-blue-500">●</div>
            <div class="flex-1">
              <div class="font-medium">${escapeHtml(locAssetAction(h.action))} · ${escapeHtml(h.description)}</div>
              <div class="text-slate-500">${new Date(h.created_at).toLocaleString()}</div>
            </div>
          </div>
        `).join('') : `<div class="text-center text-slate-400 text-xs py-4">${t('empNoData')}</div>`}
      </div>
    </div>

    <div class="flex flex-wrap justify-between gap-2 mt-6 pt-4 border-t">
      <div class="flex gap-2">
        <button onclick="printAssetTagPDF(${a.id})" class="btn btn-secondary">🏷️ ${currentLang === 'km' ? 'បោះពុម្ព QR Tag' : 'Print QR Tag'}</button>
        ${a.status === 'in_stock' ? `<button onclick="closeModal();openIssueModal(${a.id})" class="btn btn-success">📤 ${t('assetIssue')}</button>` : ''}
        ${a.status === 'in_use' ? `<button onclick="closeModal();openTransferModal(${a.id})" class="btn btn-warning">🔄 ${t('assetTransfer')}</button>` : ''}
      </div>
      <div class="flex gap-2">
        <button onclick="closeModal()" class="btn btn-secondary">${t('close')}</button>
        <button onclick="closeModal();openAssetForm(${a.id})" class="btn btn-primary">✏️ ${t('edit')}</button>
      </div>
    </div>
  `;
  openModal();
}
// ✅ មុខងារបើកមើលឯកសារពីក្នុង viewAsset
function previewAssetFileById(assetId, fileId) {
  const asset = DB.assets.find(a => a.id === assetId);
  if (!asset || !asset.files) return;
  
  const f = asset.files.find(x => String(x.id) === String(fileId));
  if (!f) return;
  
  const w = window.open('', '_blank');
  if (f.isImage) {
    w.document.write(`<html><body style="margin:0;background:#1e293b;display:flex;align-items:center;justify-content:center;height:100vh;"><img src="${f.data}" style="max-width:100%;max-height:100vh;"></body></html>`);
  } else if (f.isPDF) {
    w.document.write(`<html><body style="margin:0;background:#1e293b;"><iframe src="${f.data}" style="width:100%;height:100vh;border:none;"></iframe></body></html>`);
  } else {
    w.close();
    const link = document.createElement('a');
    link.href = f.data;
    link.download = f.name;
    link.click();
  }
}
 
// =====================================================
// ✅ ASSET ISSUE (ប្រគល់សម្ភារៈ)
// =====================================================
function openIssueModal(assetId) {
  document.getElementById('modalContainer').classList.add('modal-md');
  document.getElementById('modalContainer').classList.remove('modal-xl', 'modal-lg');
  document.getElementById('modalTitle').textContent = t('assetIssue');

  const availableAssets = DB.assets.filter(a => a.status === 'in_stock' || a.id === assetId);

  document.getElementById('modalBody').innerHTML = `
    <form onsubmit="saveIssue(event)">
      <div class="space-y-4">
        <div>
          <label class="text-sm font-medium">${t('assetName')} <span class="text-red-500">*</span></label>
          <select id="iss_asset" class="input" required onchange="previewSelectedAssetInline('iss_asset','iss_asset_preview')">
            <option value="">${t('selectPrompt')}</option>
            ${availableAssets.map(a => `
              <option value="${a.id}" ${assetId === a.id ? 'selected' : ''}>
                ${escapeHtml(a.asset_id)} - ${escapeHtml(a.item_name)} (${escapeHtml(a.serial_number || 'No SN')})
              </option>
            `).join('')}
          </select>
          <div id="iss_asset_preview" class="mt-2"></div>
        </div>

        <div>
          <label class="text-sm font-medium">${t('employee')} <span class="text-red-500">*</span></label>
          <select id="iss_employee" class="input" required>
            <option value="">${t('selectPrompt')}</option>
            ${DB.employees.filter(e => e.status === 'active').map(e => `
              <option value="${e.id}">${escapeHtml(e.full_name)} (${escapeHtml(e.employee_id || e.code)}) - ${escapeHtml(getDeptName(e.department_id))}</option>
            `).join('')}
          </select>
        </div>

        <div class="grid grid-cols-2 gap-4">
          <div>
            <label class="text-sm font-medium">${t('date')} <span class="text-red-500">*</span></label>
            <input id="iss_date" type="date" class="input" value="${new Date().toISOString().split('T')[0]}" required>
          </div>
          <div>
            <label class="text-sm font-medium">${t('assetCondition')}</label>
            <select id="iss_condition" class="input">
              ${DB.assetConditions.map(c => `<option value="${c.code}">${escapeHtml(locName(c))}</option>`).join('')}
            </select>
          </div>
        </div>

        <div>
          <label class="text-sm font-medium">${t('location')}</label>
          <select id="iss_location" class="input">
            <option value="">${t('selectPrompt')}</option>
            ${DB.assetLocations.map(l => `<option value="${l.id}">${escapeHtml(locName(l))}</option>`).join('')}
          </select>
        </div>

        <div>
          <label class="text-sm font-medium">${t('notes')}</label>
          <textarea id="iss_note" rows="2" class="input"></textarea>
        </div>

        <div>
          <label class="text-sm font-medium">${t('approve')}</label>
          <select id="iss_approver" class="input">
            <option value="">${t('none')}</option>
            ${DB.users.map(u => `<option value="${u.id}">${escapeHtml(u.name)} (${escapeHtml(getRoleLabel(u.role))})</option>`).join('')}
          </select>
        </div>
      </div>

      <div class="flex justify-end gap-2 mt-6 pt-4 border-t">
        <button type="button" onclick="closeModal()" class="btn btn-secondary">${t('cancel')}</button>
        <button type="submit" class="btn btn-primary">${t('assetIssue')}</button>
      </div>
    </form>
  `;
  openModal();
  if (assetId) previewSelectedAssetInline('iss_asset', 'iss_asset_preview');
}

function previewSelectedAssetInline(selectId, targetId) {
  const id = +document.getElementById(selectId)?.value;
  const box = document.getElementById(targetId);
  if (!box) return;
  if (!id) { box.innerHTML = ''; return; }
  const a = DB.assets.find(x => x.id === id);
  if (!a) { box.innerHTML = ''; return; }
  const km = currentLang === 'km';
  box.innerHTML = `
    <div class="p-2.5 rounded-lg bg-blue-50 border border-blue-200 text-xs flex flex-wrap items-center justify-between gap-2">
      <div>
        <span class="font-bold text-blue-800">${escapeHtml(a.item_name)}</span>
        <span class="text-slate-600">(${escapeHtml(a.brand || '')} ${escapeHtml(a.model || '')})</span>
        <div class="text-[11px] text-slate-500 mt-0.5">S/N: <b>${escapeHtml(a.serial_number || '-')}</b> · ${km ? 'ទីតាំង' : 'Loc'}: <b>${escapeHtml(a.location_name || '-')}</b> · ${km ? 'តម្លៃ' : 'Price'}: <b>$${Number(a.purchase_price || 0).toFixed(2)}</b></div>
      </div>
      <div class="flex items-center gap-1.5">
        <span class="badge badge-blue">${escapeHtml(locAssetStatus(a.status))}</span>
        <span class="badge badge-gray">${escapeHtml(locAssetCondition(a.condition || 'good'))}</span>
      </div>
    </div>
  `;
}

function saveIssue(e) {
  e.preventDefault();

  const assetId = +document.getElementById('iss_asset').value;
  const employeeId = +document.getElementById('iss_employee').value;
  const date = document.getElementById('iss_date').value;
  const condition = document.getElementById('iss_condition').value;
  const locationId = +document.getElementById('iss_location').value || null;
  const note = document.getElementById('iss_note').value.trim();
  const approverId = +document.getElementById('iss_approver').value || null;

  if (!assetId || !employeeId) {
    toast('❌ ' + t('fillRequired'), 'error');
    return;
  }

  const asset = DB.assets.find(a => a.id === assetId);
  const employee = DB.employees.find(e => e.id === employeeId);
  const location = locationId ? DB.assetLocations.find(l => l.id === locationId) : null;
  const approver = approverId ? DB.users.find(u => u.id === approverId) : null;

  if (!asset || !employee) return;

  if (asset.status === 'in_use') {
    toast('❌ ' + t('stInUse'), 'error');
    return;
  }

  const issueCode = 'ISS-' + String(DB.nextId.issue++).padStart(4, '0');

  DB.assetIssues.push({
    id: DB.nextId.issue++,
    code: issueCode,
    asset_id: assetId,
    asset_code: asset.asset_id,
    asset_name: asset.item_name,
    employee_id: employeeId,
    employee_name: employee.full_name,
    department_id: employee.department_id,
    department_name: getDeptName(employee.department_id),
    issue_date: date,
    condition: condition,
    location_id: locationId,
    location_name: location ? locName(location) : '',
    note: note,
    approver_id: approverId,
    approver_name: approver?.name || null,
    status: 'active',
    user_id: currentUser.id,
    created_at: new Date().toISOString()
  });

  asset.status = 'in_use';
  asset.condition = condition;
  asset.current_holder_id = employeeId;
  asset.current_holder_name = employee.full_name;
  if (locationId) {
    asset.location_id = locationId;
    asset.location_name = location ? locName(location) : '';
  }

  DB.assetHistory.push({
    id: DB.assetHistory.length + 1,
    asset_id: assetId,
    action: 'issued',
    description: `Issued to ${employee.full_name} (${getDeptName(employee.department_id)})`,
    user_id: currentUser.id,
    created_at: new Date().toISOString()
  });

  logAudit(currentUser.id, 'ISSUE_ASSET', 'asset', assetId, `Issued ${asset.item_name} to ${employee.full_name}`);
  saveDB();
  closeModal();
  renderAssets();
  toast(`✅ ${t('savedMsg')} (${issueCode})`);
}

function openReturnModal(assetId) {
  const inUseAssets = DB.assets.filter(a => a.status === 'in_use');

  if (!inUseAssets.length) {
    toast('❌ ' + t('empNoData'), 'error');
    return;
  }

  document.getElementById('modalContainer').classList.add('modal-md');
  document.getElementById('modalContainer').classList.remove('modal-xl', 'modal-lg');
  document.getElementById('modalTitle').textContent = t('assetReturn');

  const lblMissing = currentLang === 'km' ? 'គ្រឿងបន្ថែមដែលខ្វះ' : 'Missing Parts';
  const lblDamage = currentLang === 'km' ? 'ការខូចខាត' : 'Damage';
  const lblReceiver = currentLang === 'km' ? 'អ្នកទទួល' : 'Receiver';

  document.getElementById('modalBody').innerHTML = `
    <form onsubmit="saveReturn(event)">
      <div class="space-y-4">
        <div>
          <label class="text-sm font-medium">${t('assetName')} <span class="text-red-500">*</span></label>
          <select id="ret_asset" class="input" required onchange="previewSelectedAssetInline('ret_asset','ret_asset_preview')">
            <option value="">${t('selectPrompt')}</option>
            ${inUseAssets.map(a => `
              <option value="${a.id}" ${assetId === a.id ? 'selected' : ''}>
                ${escapeHtml(a.asset_id)} - ${escapeHtml(a.item_name)} (${escapeHtml(a.current_holder_name || 'N/A')})
              </option>
            `).join('')}
          </select>
          <div id="ret_asset_preview" class="mt-2"></div>
        </div>

        <div class="grid grid-cols-2 gap-4">
          <div>
            <label class="text-sm font-medium">${t('date')} <span class="text-red-500">*</span></label>
            <input id="ret_date" type="date" class="input" value="${new Date().toISOString().split('T')[0]}" required>
          </div>
          <div>
            <label class="text-sm font-medium">${t('assetCondition')}</label>
            <select id="ret_condition" class="input">
              ${DB.assetConditions.map(c => `<option value="${c.code}">${escapeHtml(locName(c))}</option>`).join('')}
            </select>
          </div>
        </div>

        <div>
          <label class="text-sm font-medium">${t('location')}</label>
          <select id="ret_location" class="input">
            <option value="">${t('selectPrompt')}</option>
            ${DB.assetLocations.filter(l => l.type === 'warehouse' || l.type === 'office').map(l => `
              <option value="${l.id}">${escapeHtml(locName(l))}</option>
            `).join('')}
          </select>
        </div>

        <div>
          <label class="text-sm font-medium">${lblMissing}</label>
          <input id="ret_missing" class="input" placeholder="Charger, Mouse, Bag...">
        </div>

        <div>
          <label class="text-sm font-medium">${lblDamage}</label>
          <textarea id="ret_damage" rows="2" class="input"></textarea>
        </div>

        <div>
          <label class="text-sm font-medium">${t('notes')}</label>
          <textarea id="ret_note" rows="2" class="input"></textarea>
        </div>

        <div>
          <label class="text-sm font-medium">${lblReceiver}</label>
          <select id="ret_receiver" class="input">
            <option value="">${t('none')}</option>
            ${DB.users.map(u => `<option value="${u.id}">${escapeHtml(u.name)} (${escapeHtml(getRoleLabel(u.role))})</option>`).join('')}
          </select>
        </div>
      </div>

      <div class="flex justify-end gap-2 mt-6 pt-4 border-t">
        <button type="button" onclick="closeModal()" class="btn btn-secondary">${t('cancel')}</button>
        <button type="submit" class="btn btn-primary">${t('assetReturn')}</button>
      </div>
    </form>
  `;
  openModal();
  if (assetId) previewSelectedAssetInline('ret_asset', 'ret_asset_preview');
}

function saveReturn(e) {
  e.preventDefault();

  const assetId = +document.getElementById('ret_asset').value;
  const date = document.getElementById('ret_date').value;
  const condition = document.getElementById('ret_condition').value;
  const locationId = +document.getElementById('ret_location').value || null;
  const missing = document.getElementById('ret_missing').value.trim();
  const damage = document.getElementById('ret_damage').value.trim();
  const note = document.getElementById('ret_note').value.trim();
  const receiverId = +document.getElementById('ret_receiver').value || null;

  const asset = DB.assets.find(a => a.id === assetId);
  if (!asset) return;

  const location = locationId ? DB.assetLocations.find(l => l.id === locationId) : null;
  const receiver = receiverId ? DB.users.find(u => u.id === receiverId) : null;

  const returnCode = 'RET-' + String(DB.nextId.return++).padStart(4, '0');
  const previousHolder = asset.current_holder_name;

  DB.assetReturns.push({
    id: DB.nextId.return++,
    code: returnCode,
    asset_id: assetId,
    asset_code: asset.asset_id,
    asset_name: asset.item_name,
    employee_id: asset.current_holder_id,
    employee_name: previousHolder,
    return_date: date,
    condition: condition,
    location_id: locationId,
    location_name: location ? locName(location) : '',
    missing_parts: missing,
    damage: damage,
    note: note,
    receiver_id: receiverId,
    receiver_name: receiver?.name || null,
    user_id: currentUser.id,
    created_at: new Date().toISOString()
  });

  asset.status = 'in_stock';
  asset.condition = condition;
  asset.current_holder_id = null;
  asset.current_holder_name = null;
  if (locationId) {
    asset.location_id = locationId;
    asset.location_name = location ? locName(location) : '';
  }

  DB.assetHistory.push({
    id: DB.assetHistory.length + 1,
    asset_id: assetId,
    action: 'returned',
    description: `Returned from ${previousHolder}${missing ? ` (Missing: ${missing})` : ''}`,
    user_id: currentUser.id,
    created_at: new Date().toISOString()
  });

  logAudit(currentUser.id, 'RETURN_ASSET', 'asset', assetId, `Returned ${asset.item_name}`);
  saveDB();
  closeModal();
  renderAssets();
  toast(`✅ ${t('savedMsg')} (${returnCode})`);
}

function openTransferModal(assetId) {
  const inUseAssets = DB.assets.filter(a => a.status === 'in_use' || a.status === 'in_stock');

  if (!inUseAssets.length) {
    toast('❌ ' + t('empNoData'), 'error');
    return;
  }

  document.getElementById('modalContainer').classList.add('modal-md');
  document.getElementById('modalContainer').classList.remove('modal-xl', 'modal-lg');
  document.getElementById('modalTitle').textContent = t('assetTransfer');

  document.getElementById('modalBody').innerHTML = `
    <form onsubmit="saveTransfer(event)">
      <div class="space-y-4">
        <div>
          <label class="text-sm font-medium">${t('assetName')} <span class="text-red-500">*</span></label>
          <select id="trf_asset" class="input" required onchange="updateTransferInfo()">
            <option value="">${t('selectPrompt')}</option>
            ${inUseAssets.map(a => `
              <option value="${a.id}"
                data-holder="${escapeHtml(a.current_holder_name || '')}"
                data-location="${escapeHtml(a.location_name || '')}"
                ${assetId === a.id ? 'selected' : ''}>
                ${escapeHtml(a.asset_id)} - ${escapeHtml(a.item_name)}
              </option>
            `).join('')}
          </select>
        </div>

        <div id="trf_current_info" class="p-3 bg-slate-50 rounded-lg hidden">
          <div class="text-xs space-y-1">
            <div class="flex justify-between"><span class="text-slate-500">${t('assetHolder')}:</span><span class="font-medium" id="trf_current_holder">-</span></div>
            <div class="flex justify-between"><span class="text-slate-500">${t('location')}:</span><span class="font-medium" id="trf_current_location">-</span></div>
          </div>
        </div>

        <div>
          <label class="text-sm font-medium">${t('employee')} <span class="text-red-500">*</span></label>
          <select id="trf_employee" class="input" required>
            <option value="">${t('selectPrompt')}</option>
            ${DB.employees.filter(e => e.status === 'active').map(e => `
              <option value="${e.id}">${escapeHtml(e.full_name)} (${escapeHtml(e.employee_id || e.code)}) - ${escapeHtml(getDeptName(e.department_id))}</option>
            `).join('')}
          </select>
        </div>

        <div>
          <label class="text-sm font-medium">${t('location')}</label>
          <select id="trf_location" class="input">
            <option value="">${t('selectPrompt')}</option>
            ${DB.assetLocations.map(l => `<option value="${l.id}">${escapeHtml(locName(l))}</option>`).join('')}
          </select>
        </div>

        <div>
          <label class="text-sm font-medium">${t('date')} <span class="text-red-500">*</span></label>
          <input id="trf_date" type="date" class="input" value="${new Date().toISOString().split('T')[0]}" required>
        </div>

        <div>
          <label class="text-sm font-medium">${t('leaveReason')}</label>
          <textarea id="trf_reason" rows="2" class="input"></textarea>
        </div>

        <div>
          <label class="text-sm font-medium">${t('approve')}</label>
          <select id="trf_approver" class="input">
            <option value="">${t('none')}</option>
            ${DB.users.map(u => `<option value="${u.id}">${escapeHtml(u.name)} (${escapeHtml(getRoleLabel(u.role))})</option>`).join('')}
          </select>
        </div>
      </div>

      <div class="flex justify-end gap-2 mt-6 pt-4 border-t">
        <button type="button" onclick="closeModal()" class="btn btn-secondary">${t('cancel')}</button>
        <button type="submit" class="btn btn-primary">${t('assetTransfer')}</button>
      </div>
    </form>
  `;
  openModal();

  if (assetId) updateTransferInfo();
}

function updateTransferInfo() {
  const assetId = +document.getElementById('trf_asset').value;
  const infoBox = document.getElementById('trf_current_info');

  if (!assetId) {
    infoBox.classList.add('hidden');
    return;
  }

  const asset = DB.assets.find(a => a.id === assetId);
  if (!asset) return;

  document.getElementById('trf_current_holder').textContent = asset.current_holder_name || t('none');
  document.getElementById('trf_current_location').textContent = asset.location_name || t('none');
  infoBox.classList.remove('hidden');
}

function saveTransfer(e) {
  e.preventDefault();

  const assetId = +document.getElementById('trf_asset').value;
  const newEmployeeId = +document.getElementById('trf_employee').value;
  const newLocationId = +document.getElementById('trf_location').value || null;
  const date = document.getElementById('trf_date').value;
  const reason = document.getElementById('trf_reason').value.trim();
  const approverId = +document.getElementById('trf_approver').value || null;

  const asset = DB.assets.find(a => a.id === assetId);
  const newEmployee = DB.employees.find(e => e.id === newEmployeeId);
  const newLocation = newLocationId ? DB.assetLocations.find(l => l.id === newLocationId) : null;
  const approver = approverId ? DB.users.find(u => u.id === approverId) : null;

  if (!asset || !newEmployee) return;

  const transferCode = 'TRF-' + String(DB.nextId.transfer++).padStart(4, '0');
  const fromEmployee = asset.current_holder_name || 'Warehouse';
  const fromLocation = asset.location_name || 'N/A';

  DB.assetTransfers.push({
    id: DB.nextId.transfer++,
    code: transferCode,
    asset_id: assetId,
    asset_code: asset.asset_id,
    asset_name: asset.item_name,
    from_employee_id: asset.current_holder_id,
    from_employee_name: fromEmployee,
    from_location_id: asset.location_id,
    from_location_name: fromLocation,
    to_employee_id: newEmployeeId,
    to_employee_name: newEmployee.full_name,
    to_department_name: getDeptName(newEmployee.department_id),
    to_location_id: newLocationId,
    to_location_name: newLocation ? locName(newLocation) : '',
    transfer_date: date,
    reason: reason,
    approver_id: approverId,
    approver_name: approver?.name || null,
    user_id: currentUser.id,
    created_at: new Date().toISOString()
  });

  asset.current_holder_id = newEmployeeId;
  asset.current_holder_name = newEmployee.full_name;
  asset.status = 'in_use';
  if (newLocationId) {
    asset.location_id = newLocationId;
    asset.location_name = newLocation ? locName(newLocation) : '';
  }

  DB.assetHistory.push({
    id: DB.assetHistory.length + 1,
    asset_id: assetId,
    action: 'transferred',
    description: `Transferred from ${fromEmployee} to ${newEmployee.full_name}`,
    user_id: currentUser.id,
    created_at: new Date().toISOString()
  });

  logAudit(currentUser.id, 'TRANSFER_ASSET', 'asset', assetId, `Transferred ${asset.item_name}`);
  saveDB();
  closeModal();
  renderAssets();
  toast(`✅ ${t('savedMsg')} (${transferCode})`);
}

function deleteAsset(id) {
  const a = DB.assets.find(x => x.id === id);
  if (!a) return;

  if (!confirm(`${t('delete')} "${a.item_name}" (${a.asset_id})?`)) return;

  DB.assets = DB.assets.filter(x => x.id !== id);
  logAudit(currentUser.id, 'DELETE_ASSET', 'asset', id, `Deleted ${a.item_name}`);
  saveDB();
  renderAssets();
  toast('🗑️ ' + t('deletedMsg'));
}

function exportAssetsReportExcel() {
  if (!DB.assets.length) {
    toast('❌ ' + t('empNoData'), 'error');
    return;
  }

  const headerRow = [
    t('assetCode'), t('assetName'), t('assetCategory'), 'Group', 'Brand', 'Model', t('assetSerial'),
    t('assetPurchaseDate'), t('assetPurchasePrice') + ' ($)', t('assetWarranty'),
    t('status'), t('assetCondition'), t('location'), t('assetHolder')
  ];

  const dataRows = DB.assets.map(a => [
    a.asset_id || '',
    a.item_name || '',
    a.category_name || '',
    getCatalogLabel(MASTER_CATALOGS.assetCategoryGroup, a.category_group, a.category_group || ''),
    a.brand || '',
    a.model || '',
    a.serial_number || '',
    a.purchase_date || '',
    (a.purchase_price || 0).toFixed(2),
    a.warranty_expiry || '',
    locAssetStatus(a.status),
    locAssetCondition(a.condition),
    a.location_name || '',
    a.current_holder_name || ''
  ]);

  const wsData = [
    [DB.settings.companyName || 'ក្រុមហ៊ុន សុកន ត្រេនស្ព័ត ឯ.ក'],
    [DB.settings.companyNameEn || 'SOKAN TRANSPORT PTE., LTD.'],
    [t('pageAssets')],
    [`${t('total')}: ${DB.assets.length} | ${t('totalValue')}: $${DB.assets.reduce((s,a) => s + (a.purchase_price || 0), 0).toFixed(2)}`],
    [],
    headerRow,
    ...dataRows
  ];

  const ws = XLSX.utils.aoa_to_sheet(wsData);
  ws['!cols'] = [
    { wch: 12 }, { wch: 25 }, { wch: 18 }, { wch: 18 }, { wch: 12 }, { wch: 15 }, { wch: 15 },
    { wch: 12 }, { wch: 12 }, { wch: 12 }, { wch: 14 }, { wch: 12 }, { wch: 20 }, { wch: 20 }
  ];
  ws['!merges'] = [
    { s: { r: 0, c: 0 }, e: { r: 0, c: 13 } },
    { s: { r: 1, c: 0 }, e: { r: 1, c: 13 } },
    { s: { r: 2, c: 0 }, e: { r: 2, c: 13 } },
    { s: { r: 3, c: 0 }, e: { r: 3, c: 13 } }
  ];

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Assets');
  XLSX.writeFile(wb, `Assets_Report_${new Date().toISOString().split('T')[0]}.xlsx`);
  toast('📊 Excel Downloaded');
}

// =====================================================
// ✅ ASSETS REPORT - PDF (HTML Print)
// =====================================================
function exportAssetsReportPDF2() {
  if (!DB.assets.length) {
    toast('❌ គ្មានទិន្នន័យ', 'error');
    return;
  }
  
  const printWindow = window.open('', '_blank');
  if (!printWindow) {
    toast('❌ Browser បិទ Popup', 'error');
    return;
  }
  
  const stats = {
    total: DB.assets.length,
    inUse: DB.assets.filter(a => a.status === 'in_use').length,
    inStock: DB.assets.filter(a => a.status === 'in_stock').length,
    totalValue: DB.assets.reduce((s,a) => s + (a.purchase_price || 0), 0)
  };
  
  const html = `
    <!DOCTYPE html>
    <html lang="km">
    <head>
      <meta charset="UTF-8">
      <title>Assets Report</title>
      <link href="https://fonts.googleapis.com/css2?family=Moul&family=Siemreap&display=swap" rel="stylesheet">
      <style>
        @page { size: A4 landscape; margin: 8mm; }
        * { box-sizing: border-box; }
        body { font-family: 'Siemreap', sans-serif; margin: 0; padding: 15px; color: #1e293b; font-size: 11px; }
        .header { display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 12px; padding-bottom: 10px; border-bottom: 2px solid #1e40af; min-height: 90px; }
        .header-left { display: flex; flex-direction: column; align-items: center; text-align: center; width: 220px; }
        .logo-box { width: 65px; height: 65px; display: flex; align-items: center; justify-content: center; margin-bottom: 5px; }
        .logo-box img { width: 100%; height: 100%; object-fit: contain; }
        .company-name-kh { font-family: 'Moul', serif; font-size: 11px; color: #1e40af; margin: 0; line-height: 1.5; }
        .company-name-en { font-family: 'Moul', serif; font-size: 9px; color: #1e40af; margin: 3px 0 0; }
        .header-right { text-align: center; font-family: 'Moul', serif; font-size: 12px; line-height: 1.8; color: #1e40af; padding-top: 6px; }
        .title { font-family: 'Moul', serif; font-size: 16px; margin: 12px 0 3px; text-align: center; color: #1e40af; }
        .subtitle { font-family: 'Moul', serif; font-size: 11px; margin: 0 0 15px; text-align: center; color: #1e40af; }
        .stats-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; margin-bottom: 15px; }
        .stat-card { border-radius: 6px; padding: 10px; text-align: center; border: 1px solid; }
        .stat-blue { background: #eff6ff; border-color: #bfdbfe; }
        .stat-green { background: #f0fdf4; border-color: #bbf7d0; }
        .stat-cyan { background: #ecfeff; border-color: #a5f3fc; }
        .stat-purple { background: #faf5ff; border-color: #e9d5ff; }
        .stat-value { font-family: 'Moul', serif; font-size: 18px; font-weight: bold; line-height: 1.2; }
        .stat-blue .stat-value { color: #1e40af; }
        .stat-green .stat-value { color: #16a34a; }
        .stat-cyan .stat-value { color: #0891b2; }
        .stat-purple .stat-value { color: #7c3aed; }
        .stat-label { font-family: 'Siemreap', sans-serif; font-size: 10px; color: #64748b; margin-top: 3px; }
        table { width: 100%; border-collapse: collapse; font-family: 'Siemreap', sans-serif; font-size: 10px; }
        th, td { border: 1px solid #333; padding: 5px 6px; text-align: center; vertical-align: middle; }
        th { background: #1e40af; color: white; font-family: 'Moul', serif; font-size: 9px; line-height: 1.4; }
        td.name { text-align: left; padding-left: 6px; }
        td.money { text-align: right; padding-right: 6px; }
        .footer { margin-top: 25px; display: flex; justify-content: space-around; font-family: 'Siemreap', sans-serif; font-size: 11px; }
        .signature-box { text-align: center; width: 200px; }
        .signature-line { border-top: 1px solid #333; margin-top: 50px; padding-top: 5px; }
        .footer-note { text-align: center; margin-top: 20px; font-family: 'Siemreap', sans-serif; font-size: 9px; color: #94a3b8; }
        .no-print { text-align: center; margin-top: 25px; padding-top: 15px; border-top: 1px dashed #cbd5e1; }
        .btn-print { padding: 12px 30px; font-size: 14px; cursor: pointer; background: #1e40af; color: white; border: none; border-radius: 8px; font-family: 'Siemreap', sans-serif; margin: 0 5px; }
        .btn-close { padding: 12px 30px; font-size: 14px; cursor: pointer; background: #64748b; color: white; border: none; border-radius: 8px; font-family: 'Siemreap', sans-serif; margin: 0 5px; }
        @media print { .no-print { display: none; } body { padding: 0; } }
      </style>
    </head>
    <body>
      <div class="header">
        <div class="header-left">
          <div class="logo-box">
            ${DB.settings.companyLogo ? `<img src="${DB.settings.companyLogo}">` : ''}
          </div>
          <div>
            <div class="company-name-kh">ក្រុមហ៊ុន សុកន ត្រេនស្ព័ត ឯ.ក</div>
            <div class="company-name-en">SOKAN TRANSPORT PTE., LTD.</div>
          </div>
        </div>
        <div class="header-right">
          <div>ព្រះរាជាណាចក្រកម្ពុជា</div>
          <div>ជាតិ សាសនា ព្រះមហាក្សត្រ</div>
        </div>
      </div>
      
      <div class="title">របាយការណ៍សម្ភារៈ</div>
      <div class="subtitle">Assets Report</div>
      
      <div class="stats-grid">
        <div class="stat-card stat-blue">
          <div class="stat-value">${stats.total}</div>
          <div class="stat-label">សម្ភារៈសរុប</div>
        </div>
        <div class="stat-card stat-green">
          <div class="stat-value">${stats.inUse}</div>
          <div class="stat-label">កំពុងប្រើ</div>
        </div>
        <div class="stat-card stat-cyan">
          <div class="stat-value">${stats.inStock}</div>
          <div class="stat-label">ក្នុងស្តុក</div>
        </div>
        <div class="stat-card stat-purple">
          <div class="stat-value">$${stats.totalValue.toLocaleString()}</div>
          <div class="stat-label">តម្លៃសរុប</div>
        </div>
      </div>
      
      <table>
        <thead>
          <tr>
            <th>Asset ID</th>
            <th>ឈ្មោះ</th>
            <th>ប្រភេទ</th>
            <th>Brand/Model</th>
            <th>Serial</th>
            <th>តម្លៃ ($)</th>
            <th>ស្ថានភាព</th>
            <th>ទីតាំង</th>
            <th>អ្នកកាន់</th>
          </tr>
        </thead>
        <tbody>
          ${DB.assets.map(a => `
            <tr>
              <td>${escapeHtml(a.asset_id)}</td>
              <td class="name">${escapeHtml(a.item_name)}</td>
              <td>${escapeHtml(a.category_name)}</td>
              <td>${escapeHtml(a.brand || '')} ${escapeHtml(a.model || '')}</td>
              <td>${escapeHtml(a.serial_number || '-')}</td>
              <td class="money">$${(a.purchase_price || 0).toFixed(2)}</td>
              <td>${escapeHtml(DB.assetStatuses.find(s => s.code === a.status)?.name || a.status)}</td>
              <td>${escapeHtml(a.location_name || '-')}</td>
              <td>${escapeHtml(a.current_holder_name || '-')}</td>
            </tr>
          `).join('')}
        </tbody>
      </table>
      
      <div class="footer">
        <div class="signature-box">
          <div>ហត្ថលេខាអ្នករៀបចំ</div>
          <div class="signature-line"></div>
        </div>
        <div class="signature-box">
          <div>ហត្ថលេខានាយក</div>
          <div class="signature-line"></div>
        </div>
      </div>
      
      <div class="footer-note">
        បង្កើតនៅ ថ្ងៃទី ${new Date().getDate()} ខែ ${new Date().getMonth()+1} ឆ្នាំ ${new Date().getFullYear()}
      </div>
      
      <div class="no-print">
        <button onclick="window.print()" class="btn-print">🖨️ បោះពុម្ព / Save as PDF</button>
        <button onclick="window.close()" class="btn-close">✖️ បិទ</button>
      </div>
    </body>
    </html>
  `;
  
  printWindow.document.write(html);
  printWindow.document.close();
  toast('🖨️ ចុច Print ដើម្បី Save as PDF');
}

function openAssetModal() {
  document.getElementById('modalContainer').classList.add('modal-md');
  document.getElementById('modalTitle').textContent = t('assetAdd');
  document.getElementById('modalBody').innerHTML = `
    <div class="grid grid-cols-2 gap-4">
      <div class="col-span-2"><label class="text-sm font-medium">${t('assetName')}</label><input id="a_name" class="input"></div>
      <div><label class="text-sm font-medium">${t('assetCategory')}</label><select id="a_cat" class="input">${renderCatalogOptions(MASTER_CATALOGS.assetCategoryGroup, 'IT Equipment')}</select></div>
      <div><label class="text-sm font-medium">${t('assetPurchasePrice')} ($)</label><input id="a_value" type="number" class="input" value="0"></div>
    </div>
    <div class="flex justify-end gap-2 mt-6 pt-4 border-t">
      <button onclick="closeModal()" class="btn btn-secondary">${t('cancel')}</button>
      <button onclick="saveAsset()" class="btn btn-primary">${t('save')}</button>
    </div>
  `;
  openModal();
}

function saveAsset() {
  const name = document.getElementById('a_name').value.trim();
  if (!name) return toast('❌ ' + t('fillRequired'), 'error');
  const newId = DB.nextId.asset++;
  DB.assets.push({
    id: newId,
    asset_id: 'AST-' + String(newId).padStart(5, '0'),
    code: 'AST' + String(newId).padStart(3, '0'),
    item_name: name,
    name,
    category_group: document.getElementById('a_cat').value,
    category_name: getCatalogLabel(MASTER_CATALOGS.assetCategoryGroup, document.getElementById('a_cat').value),
    purchase_price: +document.getElementById('a_value').value || 0,
    value: +document.getElementById('a_value').value || 0,
    condition: 'good',
    status: 'in_stock',
    purchase_date: new Date().toISOString().split('T')[0]
  });
  saveDB(); closeModal(); renderAssets(); toast('✅ ' + t('addedMsg'));
}


// =====================================================
// ✅ CONTRACTS MANAGEMENT
// =====================================================
function renderContracts() {
  document.getElementById('pageContent').innerHTML = `
    <div class="card">
      <div class="flex flex-wrap justify-between items-center gap-3 mb-4 pb-4 border-b">
        <div>
          <h3 class="font-bold text-lg">${t('pageContracts')}</h3>
          <p class="text-xs text-slate-500 mt-1">${t('pageContractsSub')}</p>
        </div>
        <div class="flex gap-2 flex-wrap">
          <label class="btn btn-secondary btn-sm cursor-pointer">
            📤 ${t('import')}
            <input type="file" accept=".xlsx,.xls,.csv,.pdf,.doc,.docx,.jpg,.jpeg,.png,.gif,.webp" multiple class="hidden" onchange="importContractsExcel(this)">
          </label>
          <button onclick="exportContractsExcel()" class="btn btn-secondary btn-sm">${t('excelBtn')}</button>
          <button onclick="exportContractsPDF2()" class="btn btn-secondary btn-sm">${t('pdfBtn')}</button>
          <button onclick="openContractModal()" class="btn btn-primary btn-sm">${t('conAdd')}</button>
        </div>
      </div>

      <div class="grid grid-cols-2 md:grid-cols-4 gap-3 mb-4">
        <div class="text-center p-3 bg-blue-50 rounded-lg">
          <div class="text-xl font-bold text-blue-600">${DB.contracts.length}</div>
          <div class="text-xs text-slate-500">${t('total')}</div>
        </div>
        <div class="text-center p-3 bg-green-50 rounded-lg">
          <div class="text-xl font-bold text-green-600">${DB.contracts.filter(c => c.status === 'active').length}</div>
          <div class="text-xs text-slate-500">${t('stActive')}</div>
        </div>
        <div class="text-center p-3 bg-red-50 rounded-lg">
          <div class="text-xl font-bold text-red-600">${DB.contracts.filter(c => c.status === 'expired').length}</div>
          <div class="text-xs text-slate-500">${t('stExpired')}</div>
        </div>
        <div class="text-center p-3 bg-purple-50 rounded-lg">
          <div class="text-xl font-bold text-purple-600">$${DB.contracts.reduce((s, c) => s + (c.value || 0), 0).toLocaleString()}</div>
          <div class="text-xs text-slate-500">${t('totalValue')}</div>
        </div>
      </div>

      <div class="overflow-x-auto">
        <table class="w-full text-sm">
          <thead class="bg-slate-50 border-b-2">
            <tr>
              <th class="text-left p-2">${t('code')}</th>
              <th class="text-left p-2">${t('conTitle')}</th>
              <th class="text-left p-2">${t('conType')}</th>
              <th class="text-left p-2">${t('conParty')}</th>
              <th class="text-center p-2">${t('conEnd')}</th>
              <th class="text-right p-2">${t('conValue')} ($)</th>
              <th class="text-center p-2">${t('status')}</th>
              <th class="text-right p-2">${t('actions')}</th>
            </tr>
          </thead>
          <tbody>
            ${DB.contracts.length ? DB.contracts.map(c => `
              <tr class="border-b hover:bg-slate-50">
                <td class="p-2 font-mono text-xs text-blue-600 font-bold">${escapeHtml(c.code || '')}</td>
                <td class="p-2 font-medium">${escapeHtml(c.title || '')}</td>
                <td class="p-2 text-xs">${escapeHtml(getCatalogLabel(MASTER_CATALOGS.contractType, c.type))}</td>
                <td class="p-2 text-xs text-slate-600">${escapeHtml(c.party || '-')}</td>
                <td class="p-2 text-center text-xs text-slate-500">${escapeHtml(c.end_date || '-')}</td>
                <td class="p-2 text-right font-bold text-green-600">$${(c.value || 0).toLocaleString()}</td>
                <td class="p-2 text-center">${statusBadge(c.status)}</td>
                <td class="p-2 text-right whitespace-nowrap">
                  ${(c.attachments || []).length ? `<button onclick="viewContractAttachments(${c.id})" class="text-blue-600 hover:bg-blue-50 px-2 py-1 rounded text-xs" title="${escapeHtml(t('view'))}">📎 ${(c.attachments || []).length}</button>` : ''}
                  <button onclick="openContractModal(${c.id})" class="text-amber-600 hover:bg-amber-50 px-2 py-1 rounded text-xs" title="${escapeHtml(t('edit'))}">✏️</button>
                  <button onclick="deleteContract(${c.id})" class="text-red-600 hover:bg-red-50 px-2 py-1 rounded text-xs" title="${escapeHtml(t('delete'))}">🗑️</button>
                </td>
              </tr>
            `).join('') : `<tr><td colspan="8" class="text-center p-8 text-slate-400">${t('empNoData')}</td></tr>`}
          </tbody>
        </table>
      </div>
    </div>
  `;
}
// =====================================================
// ✅ IMPORT CONTRACTS - គាំទ្រ PDF, Word, Image, Excel
// =====================================================
function importContractsExcel(input) {
  const files = Array.from(input.files);
  if (!files.length) return;
  
  // ✅ បែងចែក File
  const dataFiles = [];      // Excel/CSV
  const attachFiles = [];    // PDF/Word/Image
  
  files.forEach(file => {
    const name = file.name.toLowerCase();
    const type = file.type || '';
    
    // ✅ Data Files (Excel/CSV)
    if (name.endsWith('.xlsx') || name.endsWith('.xls') || name.endsWith('.csv')) {
      dataFiles.push(file);
      return;
    }
    
    // ✅ Attachment Files (PDF/Word/Image)
    if (
      type === 'application/pdf' || name.endsWith('.pdf') ||
      type.includes('word') || type.includes('document') || name.endsWith('.doc') || name.endsWith('.docx') ||
      type.startsWith('image/') || name.match(/\.(jpg|jpeg|png|gif|webp)$/i)
    ) {
      attachFiles.push(file);
      return;
    }
    
    // ⚠️ បើមិនស្គាល់ → ដាក់ក្នុង Attachment
    attachFiles.push(file);
  });
  
  console.log('📊 Data Files:', dataFiles.map(f => f.name));
  console.log('📎 Attach Files:', attachFiles.map(f => f.name));
  
  // ✅ បើមានតែ Attachment Files → Upload ភ្លាម
  if (dataFiles.length === 0 && attachFiles.length > 0) {
    showAttachContractModal(attachFiles);
    input.value = '';
    return;
  }
  
  // ✅ បើមាន Data Files → បង្ហាញ Modal ជ្រើសរបៀប
  showImportChoiceModal(dataFiles, attachFiles);
  input.value = '';
}

function showImportChoiceModal(dataFiles, attachFiles) {
  document.getElementById('modalContainer').classList.add('modal-md');
  document.getElementById('modalContainer').classList.remove('modal-xl', 'modal-lg');
  document.getElementById('modalTitle').textContent = `📤 ${t('import')}`;

  document.getElementById('modalBody').innerHTML = `
    <div class="space-y-4">
      <div class="p-3 bg-blue-50 border border-blue-200 rounded-lg">
        <div class="text-sm font-medium text-blue-700 mb-1">📋 ${currentLang === 'km' ? 'ព័ត៌មានឯកសារ' : 'File Summary'}</div>
        <div class="text-xs text-blue-600">${t('total')}: ${dataFiles.length + attachFiles.length}</div>
      </div>

      ${dataFiles.length > 0 ? `
        <div class="p-3 bg-green-50 border border-green-200 rounded-lg">
          <div class="text-sm font-medium text-green-700 mb-1">📊 Data Files (${dataFiles.length})</div>
          <div class="text-xs text-green-600 mt-2 space-y-1">
            ${dataFiles.map(f => `<div>• ${escapeHtml(f.name)}</div>`).join('')}
          </div>
        </div>
      ` : ''}

      ${attachFiles.length > 0 ? `
        <div class="p-3 bg-amber-50 border border-amber-200 rounded-lg">
          <div class="text-sm font-medium text-amber-700 mb-1">📎 Attachment Files (${attachFiles.length})</div>
          <div class="text-xs text-amber-600 mt-2 space-y-1">
            ${attachFiles.map(f => {
              const size = (f.size / 1024).toFixed(1) + ' KB';
              let icon = '📎';
              if (f.type === 'application/pdf' || f.name.endsWith('.pdf')) icon = '📕';
              else if (f.type.includes('word') || f.name.endsWith('.doc') || f.name.endsWith('.docx')) icon = '📘';
              else if (f.type.startsWith('image/')) icon = '🖼️';
              return `<div>${icon} ${escapeHtml(f.name)} (${size})</div>`;
            }).join('')}
          </div>
        </div>
      ` : ''}

      <div>
        <label class="text-sm font-medium">${currentLang === 'km' ? 'ជ្រើសរបៀបនាំចូល៖' : 'Select Import Mode:'}</label>
        <div class="space-y-2 mt-2">
          ${dataFiles.length > 0 ? `
            <label class="flex items-center gap-2 p-2 border rounded-lg cursor-pointer hover:bg-green-50">
              <input type="radio" name="imp_choice" value="data" checked onchange="toggleAttachSection3()">
              <span class="text-sm">📊 ${currentLang === 'km' ? 'នាំចូលជា' : 'Import as'} <b>Data</b> (Excel/CSV)</span>
            </label>
          ` : ''}
          ${attachFiles.length > 0 ? `
            <label class="flex items-center gap-2 p-2 border rounded-lg cursor-pointer hover:bg-amber-50">
              <input type="radio" name="imp_choice" value="attach" ${dataFiles.length === 0 ? 'checked' : ''} onchange="toggleAttachSection3()">
              <span class="text-sm">📎 ${currentLang === 'km' ? 'ផ្ទុកឡើងជា' : 'Upload as'} <b>Attachment</b> (PDF/Word/Image)</span>
            </label>
          ` : ''}
        </div>
      </div>

      <div id="attach_section_3" class="${attachFiles.length > 0 && dataFiles.length === 0 ? '' : 'hidden'}">
        <label class="text-sm font-medium">${currentLang === 'km' ? 'ភ្ជាប់ទៅកិច្ចសន្យា៖' : 'Attach to Contract:'}</label>
        <select id="attach_contract_3" class="input mt-1">
          <option value="">${t('selectPrompt')}</option>
          ${DB.contracts.map(c => `<option value="${c.id}">${escapeHtml(c.code)} - ${escapeHtml(c.title)}</option>`).join('')}
        </select>
      </div>

      <div class="flex justify-end gap-2 pt-4 border-t">
        <button type="button" onclick="closeModal()" class="btn btn-secondary">${t('cancel')}</button>
        <button type="button" onclick="executeImportChoice()" class="btn btn-primary">📤 ${t('import')}</button>
      </div>
    </div>
  `;
  openModal();

  window._importData3 = dataFiles;
  window._importAttach3 = attachFiles;
}

function toggleAttachSection3() {
  const type = document.querySelector('input[name="imp_choice"]:checked')?.value;
  const section = document.getElementById('attach_section_3');
  if (!section) return;
  if (type === 'attach') section.classList.remove('hidden');
  else section.classList.add('hidden');
}

function executeImportChoice() {
  const type = document.querySelector('input[name="imp_choice"]:checked')?.value;
  if (type === 'data') {
    doImportData3();
  } else {
    doImportAttach3();
  }
}

function doImportData3() {
  const files = window._importData3 || [];
  if (!files.length) return toast(`❌ ${t('empNoData')}`, 'error');

  closeModal();
  showLoading(t('loadingText'));

  let totalAdded = 0;
  let totalSkipped = 0;
  let done = 0;

  files.forEach(file => {
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const data = new Uint8Array(e.target.result);
        const workbook = XLSX.read(data, { type: 'array' });
        const sheet = workbook.Sheets[workbook.SheetNames[0]];
        const rows = XLSX.utils.sheet_to_json(sheet);

        rows.forEach(row => {
          const title = String(row['ចំណងជើង'] || row['ចំណងជើងកិច្ចសន្យា'] || row['Title'] || row['Contract Title'] || row['title'] || '').trim();
          if (!title) { totalSkipped++; return; }

          const dup = DB.contracts.find(c => c.title === title);
          if (dup) { totalSkipped++; return; }

          const rawType = String(row['ប្រភេទ'] || row['ប្រភេទកិច្ចសន្យា'] || row['Type'] || row['Contract Type'] || 'Employment').trim();
          const typeCode = getCatalogItem(MASTER_CATALOGS.contractType, rawType)?.code || rawType;
          const party = String(row['ភាគីពាក់ព័ន្ធ'] || row['ភាគី'] || row['Party'] || row['Employee / Party'] || '').trim();
          const startDate = String(row['ថ្ងៃចាប់ផ្តើម'] || row['Start Date'] || row['start_date'] || '').trim();
          const endDate = String(row['ថ្ងៃបញ្ចប់'] || row['End Date'] || row['end_date'] || '').trim();
          const rawStatus = String(row['ស្ថានភាព'] || row['Status'] || 'active').trim().toLowerCase();
          const normStatus = ['expired', 'cancelled', 'pending', 'active'].includes(rawStatus) ? rawStatus : 'active';

          const newId = DB.nextId.contract++;
          DB.contracts.push({
            id: newId,
            code: 'CT' + String(newId).padStart(3, '0'),
            title: title,
            type: typeCode,
            party: party,
            start_date: startDate,
            end_date: endDate,
            value: +(row['តម្លៃ ($)'] || row['តម្លៃ'] || row['Value'] || 0) || 0,
            status: normStatus,
            attachments: [],
            created_at: new Date().toISOString()
          });
          totalAdded++;
        });
      } catch(err) {
        console.error(err);
      }

      done++;
      if (done === files.length) {
        hideLoading();
        saveDB();
        renderContracts();
        toast(currentLang === 'km' ? `✅ នាំចូលបាន ${totalAdded} (រំលង ${totalSkipped})` : `✅ Imported ${totalAdded} (skipped ${totalSkipped})`);
      }
    };
    reader.readAsArrayBuffer(file);
  });
}

function doImportAttach3() {
  const files = window._importAttach3 || [];
  if (!files.length) return toast(`❌ ${t('empNoData')}`, 'error');

  const contractId = +document.getElementById('attach_contract_3')?.value;
  if (!contractId) return toast(`❌ ${t('fillRequired')}`, 'error');

  const contract = DB.contracts.find(c => c.id === contractId);
  if (!contract) return;

  closeModal();
  showLoading(t('loadingText'));

  if (!contract.attachments) contract.attachments = [];

  let uploaded = 0;
  let errors = 0;

  files.forEach(file => {
    if (file.size > 10 * 1024 * 1024) {
      toast(`❌ ${file.name} (> 10MB)`, 'error');
      errors++;
      return;
    }

    const reader = new FileReader();
    reader.onload = (e) => {
      const isPDF = file.type === 'application/pdf' || file.name.endsWith('.pdf');
      const isWord = file.type.includes('word') || file.name.endsWith('.doc') || file.name.endsWith('.docx');
      const isImage = file.type.startsWith('image/') || file.name.match(/\.(jpg|jpeg|png|gif|webp)$/i);

      contract.attachments.push({
        id: Date.now() + Math.random(),
        name: file.name,
        size: (file.size / 1024).toFixed(1) + ' KB',
        type: file.type || 'file',
        isPDF: isPDF,
        isWord: isWord,
        isImage: isImage,
        data: e.target.result,
        uploaded_at: new Date().toISOString()
      });

      uploaded++;

      if (uploaded + errors === files.length) {
        hideLoading();
        logAudit(currentUser.id, 'UPLOAD_ATTACHMENTS', 'contract', contractId, `Uploaded ${uploaded} files`);
        saveDB();
        renderContracts();
        toast(`✅ ${t('upload')}: ${uploaded}`);
      }
    };
    reader.readAsDataURL(file);
  });
}

function showAttachContractModal(attachFiles) {
  document.getElementById('modalContainer').classList.add('modal-md');
  document.getElementById('modalContainer').classList.remove('modal-xl', 'modal-lg');
  document.getElementById('modalTitle').textContent = `📎 ${t('upload')}`;

  document.getElementById('modalBody').innerHTML = `
    <div class="space-y-4">
      <div class="p-3 bg-amber-50 border border-amber-200 rounded-lg">
        <div class="text-sm font-medium text-amber-700 mb-2">📎 ${t('docFile')} (${attachFiles.length})</div>
        <div class="space-y-1">
          ${attachFiles.map(f => {
            const size = (f.size / 1024).toFixed(1) + ' KB';
            let icon = '📎';
            if (f.type === 'application/pdf' || f.name.endsWith('.pdf')) icon = '📕';
            else if (f.type.includes('word') || f.name.endsWith('.doc') || f.name.endsWith('.docx')) icon = '📘';
            else if (f.type.startsWith('image/')) icon = '🖼️';
            return `<div class="text-xs">${icon} ${escapeHtml(f.name)} (${size})</div>`;
          }).join('')}
        </div>
      </div>

      <div>
        <label class="text-sm font-medium">${currentLang === 'km' ? 'ភ្ជាប់ទៅកិច្ចសន្យា' : 'Attach to Contract'} <span class="text-red-500">*</span></label>
        <select id="attach_contract_solo" class="input mt-1">
          <option value="">${t('selectPrompt')}</option>
          ${DB.contracts.map(c => `<option value="${c.id}">${escapeHtml(c.code)} - ${escapeHtml(c.title)}</option>`).join('')}
        </select>
        ${DB.contracts.length === 0 ? `<p class="text-xs text-red-500 mt-1">⚠️ ${t('empNoData')}</p>` : ''}
      </div>

      <div class="flex justify-end gap-2 pt-4 border-t">
        <button type="button" onclick="closeModal()" class="btn btn-secondary">${t('cancel')}</button>
        <button type="button" onclick="doAttachSolo()" class="btn btn-primary">📤 ${t('upload')}</button>
      </div>
    </div>
  `;
  openModal();

  window._importAttachSolo = attachFiles;
}

function doAttachSolo() {
  const files = window._importAttachSolo || [];
  if (!files.length) return toast(`❌ ${t('empNoData')}`, 'error');

  const contractId = +document.getElementById('attach_contract_solo')?.value;
  if (!contractId) return toast(`❌ ${t('fillRequired')}`, 'error');

  const contract = DB.contracts.find(c => c.id === contractId);
  if (!contract) return;

  closeModal();
  showLoading(t('loadingText'));

  if (!contract.attachments) contract.attachments = [];

  let uploaded = 0;
  let errors = 0;

  files.forEach(file => {
    if (file.size > 10 * 1024 * 1024) {
      toast(`❌ ${file.name} (> 10MB)`, 'error');
      errors++;
      return;
    }

    const reader = new FileReader();
    reader.onload = (e) => {
      const isPDF = file.type === 'application/pdf' || file.name.endsWith('.pdf');
      const isWord = file.type.includes('word') || file.name.endsWith('.doc') || file.name.endsWith('.docx');
      const isImage = file.type.startsWith('image/') || file.name.match(/\.(jpg|jpeg|png|gif|webp)$/i);

      contract.attachments.push({
        id: Date.now() + Math.random(),
        name: file.name,
        size: (file.size / 1024).toFixed(1) + ' KB',
        type: file.type || 'file',
        isPDF: isPDF,
        isWord: isWord,
        isImage: isImage,
        data: e.target.result,
        uploaded_at: new Date().toISOString()
      });

      uploaded++;

      if (uploaded + errors === files.length) {
        hideLoading();
        logAudit(currentUser.id, 'UPLOAD_ATTACHMENTS', 'contract', contractId, `Uploaded ${uploaded} files`);
        saveDB();
        renderContracts();
        toast(`✅ ${t('upload')}: ${uploaded}`);
      }
    };
    reader.readAsDataURL(file);
  });
}


function toggleAttachSection2() {
  const type = document.querySelector('input[name="impType"]:checked')?.value;
  const section = document.getElementById('attachSection2');
  if (!section) return;
  if (type === 'attach') section.classList.remove('hidden');
  else section.classList.add('hidden');
}

function doImport2() {
  const type = document.querySelector('input[name="impType"]:checked')?.value;
  
  if (type === 'data') {
    doImportData2();
  } else {
    doImportAttach2();
  }
}

function doImportData2() {
  const files = window._importData2 || [];
  if (!files.length) return toast('❌ គ្មាន File', 'error');
  
  closeModal();
  showLoading('កំពុងនាំចូល...');
  
  let totalAdded = 0;
  let totalSkipped = 0;
  let done = 0;
  
  files.forEach(file => {
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const data = new Uint8Array(e.target.result);
        const workbook = XLSX.read(data, { type: 'array' });
        const sheet = workbook.Sheets[workbook.SheetNames[0]];
        const rows = XLSX.utils.sheet_to_json(sheet);
        
        rows.forEach(row => {
          const title = String(row['ចំណងជើង'] || row['Title'] || row['title'] || '').trim();
          if (!title) { totalSkipped++; return; }
          
          const dup = DB.contracts.find(c => c.title === title);
          if (dup) { totalSkipped++; return; }
          
          const newId = DB.nextId.contract++;
          DB.contracts.push({
            id: newId,
            code: 'CT' + String(newId).padStart(3, '0'),
            title: title,
            type: String(row['ប្រភេទ'] || row['Type'] || 'Employment').trim(),
            value: +(row['តម្លៃ ($)'] || row['Value'] || 0) || 0,
            status: String(row['ស្ថានភាព'] || row['Status'] || 'active').toLowerCase(),
            attachments: [],
            created_at: new Date().toISOString()
          });
          totalAdded++;
        });
      } catch(err) {
        console.error(err);
      }
      
      done++;
      if (done === files.length) {
        hideLoading();
        saveDB();
        renderContracts();
        toast(`✅ នាំចូលបាន ${totalAdded} (រំលង ${totalSkipped})`);
      }
    };
    reader.readAsArrayBuffer(file);
  });
}

function doImportAttach2() {
  const files = window._importAttach2 || [];
  if (!files.length) return toast('❌ គ្មាន File', 'error');
  
  const contractId = +document.getElementById('attachContractId2')?.value;
  if (!contractId) return toast('❌ សូមជ្រើសកិច្ចសន្យា', 'error');
  
  const contract = DB.contracts.find(c => c.id === contractId);
  if (!contract) return;
  
  closeModal();
  showLoading('កំពុង Upload...');
  
  if (!contract.attachments) contract.attachments = [];
  
  let uploaded = 0;
  files.forEach(file => {
    if (file.size > 10 * 1024 * 1024) {
      toast(`❌ ${file.name} ធំពេក`, 'error');
      return;
    }
    
    const reader = new FileReader();
    reader.onload = (e) => {
      contract.attachments.push({
        id: Date.now() + Math.random(),
        name: file.name,
        size: (file.size / 1024).toFixed(1) + ' KB',
        type: file.type,
        isPDF: file.type === 'application/pdf',
        isImage: file.type.startsWith('image/'),
        isWord: file.type.includes('word'),
        data: e.target.result,
        uploaded_at: new Date().toISOString()
      });
      
      uploaded++;
      if (uploaded === files.length) {
        hideLoading();
        saveDB();
        renderContracts();
        toast(`✅ Upload បាន ${uploaded} ឯកសារ`);
      }
    };
    reader.readAsDataURL(file);
  });
}
// ✅ Modal ជ្រើសរបៀប Import
function showImportModal(dataFiles, attachFiles) {
  document.getElementById('modalContainer').classList.add('modal-md');
  document.getElementById('modalContainer').classList.remove('modal-xl', 'modal-lg');
  document.getElementById('modalTitle').textContent = '📤 នាំចូលឯកសារ';
  
  document.getElementById('modalBody').innerHTML = `
    <div class="space-y-4">
      <div class="p-3 bg-blue-50 border border-blue-200 rounded-lg">
        <div class="text-sm font-medium text-blue-700 mb-1">📋 ព័ត៌មាន</div>
        <div class="text-xs text-blue-600">អ្នកបានជ្រើស File សរុប ${dataFiles.length + attachFiles.length} ឯកសារ</div>
      </div>
      
      ${dataFiles.length > 0 ? `
        <div class="p-3 bg-green-50 border border-green-200 rounded-lg">
          <div class="text-sm font-medium text-green-700 mb-1">📊 Data Files (${dataFiles.length})</div>
          <div class="text-xs text-green-600 mb-2">File ទាំងនេះនឹង Import ជា Data</div>
          <div class="space-y-1">
            ${dataFiles.map(f => `<div class="text-xs font-mono">• ${escapeHtml(f.name)}</div>`).join('')}
          </div>
        </div>
      ` : ''}
      
      ${attachFiles.length > 0 ? `
        <div class="p-3 bg-amber-50 border border-amber-200 rounded-lg">
          <div class="text-sm font-medium text-amber-700 mb-1">📎 Attachment Files (${attachFiles.length})</div>
          <div class="text-xs text-amber-600 mb-2">File ទាំងនេះនឹងភ្ជាប់ជា Attachment</div>
          <div class="space-y-1">
            ${attachFiles.map(f => `<div class="text-xs font-mono">• ${escapeHtml(f.name)} (${(f.size/1024).toFixed(1)} KB)</div>`).join('')}
          </div>
        </div>
      ` : ''}
      
      <div>
        <label class="text-sm font-medium">ជ្រើសរបៀប Import</label>
        <div class="space-y-2 mt-2">
          ${dataFiles.length > 0 ? `
            <label class="flex items-center gap-2 p-2 border rounded-lg cursor-pointer hover:bg-green-50">
              <input type="radio" name="import_type" value="data" checked onchange="toggleAttachSection()">
              <span class="text-sm">📊 Import ជា <b>Data</b> (Excel/CSV)</span>
            </label>
          ` : ''}
          ${attachFiles.length > 0 ? `
            <label class="flex items-center gap-2 p-2 border rounded-lg cursor-pointer hover:bg-amber-50">
              <input type="radio" name="import_type" value="attach" ${dataFiles.length === 0 ? 'checked' : ''} onchange="toggleAttachSection()">
              <span class="text-sm">📎 Import ជា <b>Attachment</b> (PDF/Word/Image)</span>
            </label>
          ` : ''}
        </div>
      </div>
      
      <div id="attach_contract_section" class="${attachFiles.length > 0 && dataFiles.length === 0 ? '' : 'hidden'}">
        <label class="text-sm font-medium">ភ្ជាប់ទៅកិច្ចសន្យា</label>
        <select id="attach_contract_id" class="input mt-1">
          <option value="">-- ជ្រើសកិច្ចសន្យា --</option>
          ${DB.contracts.map(c => `<option value="${c.id}">${escapeHtml(c.code)} - ${escapeHtml(c.title)}</option>`).join('')}
        </select>
      </div>
      
      <div class="flex justify-end gap-2 pt-4 border-t">
        <button type="button" onclick="closeModal()" class="btn btn-secondary">បោះបង់</button>
        <button type="button" onclick="executeImport()" class="btn btn-primary">📤 នាំចូល</button>
      </div>
    </div>
  `;
  openModal();
  
  // ✅ Store files globally
  window._importDataFiles = dataFiles;
  window._importAttachFiles = attachFiles;
}

// ✅ Toggle Attachment Section
function toggleAttachSection() {
  const importType = document.querySelector('input[name="import_type"]:checked')?.value;
  const section = document.getElementById('attach_contract_section');
  if (!section) return;
  
  if (importType === 'attach') {
    section.classList.remove('hidden');
  } else {
    section.classList.add('hidden');
  }
}

// ✅ Execute Import
function executeImport() {
  const importType = document.querySelector('input[name="import_type"]:checked')?.value;
  
  if (importType === 'data') {
    importDataFiles();
  } else if (importType === 'attach') {
    importAttachFiles();
  }
}

// ✅ Import Data Files (Excel/CSV)
function importDataFiles() {
  const dataFiles = window._importDataFiles || [];
  if (!dataFiles.length) return toast('❌ គ្មាន File', 'error');
  
  closeModal();
  withLoading('កំពុងនាំចូល...', () => {
    let totalAdded = 0;
    let totalSkipped = 0;
    let fileIndex = 0;
    
    if (dataFiles.length === 0) {
      hideLoading();
      return;
    }
    
    dataFiles.forEach(file => {
      const reader = new FileReader();
      reader.onload = (e) => {
        try {
          const data = new Uint8Array(e.target.result);
          const workbook = XLSX.read(data, { type: 'array' });
          const sheet = workbook.Sheets[workbook.SheetNames[0]];
          const rows = XLSX.utils.sheet_to_json(sheet);
          
          rows.forEach(row => {
            const title = String(
              row['ចំណងជើង'] || row['Title'] || row['title'] || ''
            ).trim();
            
            if (!title) { totalSkipped++; return; }
            
            const type = String(
              row['ប្រភេទ'] || row['Type'] || row['type'] || 'Employment'
            ).trim();
            
            const value = +(
              row['តម្លៃ ($)'] || row['តម្លៃ'] || row['Value'] || row['value'] || 0
            ) || 0;
            
            const status = String(
              row['ស្ថានភាព'] || row['Status'] || row['status'] || 'active'
            ).trim().toLowerCase();
            
            // ✅ Duplicate Check
            const dup = DB.contracts.find(c => c.title === title);
            if (dup) { totalSkipped++; return; }
            
            const newId = DB.nextId.contract++;
            DB.contracts.push({
              id: newId,
              code: 'CT' + String(newId).padStart(3, '0'),
              title: title,
              type: type,
              value: value,
              status: status === 'expired' ? 'expired' : 
                      status === 'cancelled' ? 'cancelled' : 'active',
              attachments: [],
              created_at: new Date().toISOString()
            });
            
            totalAdded++;
          });
          
          fileIndex++;
          if (fileIndex === dataFiles.length) {
            logAudit(currentUser.id, 'BULK_IMPORT_CONTRACTS', 'contract', null, `Imported ${totalAdded}, skipped ${totalSkipped}`);
            saveDB();
            renderContracts();
            toast(`✅ នាំចូលបាន ${totalAdded} (រំលង ${totalSkipped})`);
          }
          
        } catch(err) {
          console.error(err);
          toast(`❌ ${file.name}: ឯកសារមិនត្រឹមត្រូវ`, 'error');
        }
      };
      reader.readAsArrayBuffer(file);
    });
  });
}

// ✅ Import Attachment Files (PDF/Word/Image)
function importAttachFiles() {
  const attachFiles = window._importAttachFiles || [];
  if (!attachFiles.length) return toast('❌ គ្មាន File', 'error');
  
  const contractId = +document.getElementById('attach_contract_id')?.value;
  if (!contractId) {
    toast('❌ សូមជ្រើសកិច្ចសន្យា', 'error');
    return;
  }
  
  const contract = DB.contracts.find(c => c.id === contractId);
  if (!contract) return;
  
  closeModal();
  withLoading('កំពុង Upload...', () => {
    if (!contract.attachments) contract.attachments = [];
    
    let uploaded = 0;
    attachFiles.forEach(file => {
      // ✅ Check size (max 10MB)
      if (file.size > 10 * 1024 * 1024) {
        toast(`❌ ${file.name} ធំពេក (max 10MB)`, 'error');
        return;
      }
      
      const reader = new FileReader();
      reader.onload = (e) => {
        contract.attachments.push({
          id: Date.now() + Math.random(),
          name: file.name,
          size: (file.size / 1024).toFixed(1) + ' KB',
          type: file.type || 'file',
          isPDF: file.type === 'application/pdf',
          isImage: file.type.startsWith('image/'),
          isWord: file.type.includes('word') || file.name.endsWith('.doc') || file.name.endsWith('.docx'),
          data: e.target.result,
          uploaded_at: new Date().toISOString()
        });
        
        uploaded++;
        
        if (uploaded === attachFiles.length) {
          logAudit(currentUser.id, 'UPLOAD_CONTRACT_ATTACHMENTS', 'contract', contractId, `Uploaded ${uploaded} files`);
          saveDB();
          renderContracts();
          toast(`✅ Upload បាន ${uploaded} ឯកសារ`);
        }
      };
      reader.readAsDataURL(file);
    });
  });
}



// =====================================================
// ✅ CONTRACTS REPORT - EXCEL
// =====================================================
function exportContractsExcel() {
  if (!DB.contracts.length) {
    toast(`❌ ${t('empNoData')}`, 'error');
    return;
  }

  const headerRow = [
    '#', t('code'), t('conTitle'), t('conType'), t('conParty'),
    t('conStart'), t('conEnd'), `${t('conValue')} ($)`, t('status'), t('createdAt')
  ];

  const dataRows = DB.contracts.map((c, idx) => [
    String(idx + 1).padStart(2, '0'),
    c.code || '',
    c.title || '',
    getCatalogLabel(MASTER_CATALOGS.contractType, c.type),
    c.party || '-',
    c.start_date || '-',
    c.end_date || '-',
    (c.value || 0).toFixed(2),
    c.status || '',
    c.created_at ? new Date(c.created_at).toLocaleDateString(getDateLocale()) : ''
  ]);

  const wsData = [
    [DB.settings.companyName || 'ក្រុមហ៊ុន សុកន ត្រេនស្ព័ត ឯ.ក'],
    [DB.settings.companyNameEn || 'SOKAN TRANSPORT PTE., LTD.'],
    [t('pageContracts')],
    [`${t('total')}: ${DB.contracts.length} | ${t('totalValue')}: $${DB.contracts.reduce((s, c) => s + (c.value || 0), 0).toLocaleString()}`],
    [],
    headerRow,
    ...dataRows
  ];

  const ws = XLSX.utils.aoa_to_sheet(wsData);
  ws['!cols'] = [
    { wch: 6 }, { wch: 12 }, { wch: 32 }, { wch: 24 }, { wch: 22 },
    { wch: 14 }, { wch: 14 }, { wch: 14 }, { wch: 12 }, { wch: 15 }
  ];
  ws['!merges'] = [
    { s: { r: 0, c: 0 }, e: { r: 0, c: 9 } },
    { s: { r: 1, c: 0 }, e: { r: 1, c: 9 } },
    { s: { r: 2, c: 0 }, e: { r: 2, c: 9 } },
    { s: { r: 3, c: 0 }, e: { r: 3, c: 9 } }
  ];
  ws['!rows'] = [
    { hpt: 25 }, { hpt: 22 }, { hpt: 22 }, { hpt: 20 }, { hpt: 5 },
    { hpt: 30 },
    ...dataRows.map(() => ({ hpt: 25 }))
  ];

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Contracts');
  XLSX.writeFile(wb, `Contracts_Report_${new Date().toISOString().split('T')[0]}.xlsx`);
  toast(`📊 ${t('excelBtn')}`);
}

// =====================================================
// ✅ CONTRACTS REPORT - PDF (HTML Print)
// =====================================================
function exportContractsPDF2() {
  if (!DB.contracts.length) {
    toast('❌ គ្មានទិន្នន័យ', 'error');
    return;
  }
  
  const printWindow = window.open('', '_blank');
  if (!printWindow) {
    toast('❌ Browser បិទ Popup', 'error');
    return;
  }
  
  const stats = {
    total: DB.contracts.length,
    active: DB.contracts.filter(c => c.status === 'active').length,
    expired: DB.contracts.filter(c => c.status === 'expired').length,
    totalValue: DB.contracts.reduce((s,c) => s + (c.value || 0), 0)
  };
  
  const html = `
    <!DOCTYPE html>
    <html lang="km">
    <head>
      <meta charset="UTF-8">
      <title>Contracts Report</title>
      <link href="https://fonts.googleapis.com/css2?family=Moul&family=Siemreap&display=swap" rel="stylesheet">
      <style>
        @page { size: A4 landscape; margin: 8mm; }
        * { box-sizing: border-box; }
        body { font-family: 'Siemreap', sans-serif; margin: 0; padding: 15px; color: #1e293b; font-size: 11px; }
        .header { display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 12px; padding-bottom: 10px; border-bottom: 2px solid #1e40af; min-height: 90px; }
        .header-left { display: flex; flex-direction: column; align-items: center; text-align: center; width: 220px; }
        .logo-box { width: 65px; height: 65px; display: flex; align-items: center; justify-content: center; margin-bottom: 5px; }
        .logo-box img { width: 100%; height: 100%; object-fit: contain; }
        .company-name-kh { font-family: 'Moul', serif; font-size: 11px; color: #1e40af; }
        .company-name-en { font-family: 'Moul', serif; font-size: 9px; color: #1e40af; margin-top: 3px; }
        .header-right { text-align: center; font-family: 'Moul', serif; font-size: 12px; line-height: 1.8; color: #1e40af; padding-top: 6px; }
        .title { font-family: 'Moul', serif; font-size: 16px; margin: 12px 0 3px; text-align: center; color: #1e40af; }
        .subtitle { font-family: 'Moul', serif; font-size: 11px; margin: 0 0 15px; text-align: center; color: #1e40af; }
        .stats-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; margin-bottom: 15px; }
        .stat-card { border-radius: 6px; padding: 10px; text-align: center; border: 1px solid; }
        .stat-blue { background: #eff6ff; border-color: #bfdbfe; }
        .stat-green { background: #f0fdf4; border-color: #bbf7d0; }
        .stat-red { background: #fef2f2; border-color: #fecaca; }
        .stat-purple { background: #faf5ff; border-color: #e9d5ff; }
        .stat-value { font-family: 'Moul', serif; font-size: 18px; font-weight: bold; line-height: 1.2; }
        .stat-blue .stat-value { color: #1e40af; }
        .stat-green .stat-value { color: #16a34a; }
        .stat-red .stat-value { color: #dc2626; }
        .stat-purple .stat-value { color: #7c3aed; }
        .stat-label { font-family: 'Siemreap', sans-serif; font-size: 10px; color: #64748b; margin-top: 3px; }
        table { width: 100%; border-collapse: collapse; font-family: 'Siemreap', sans-serif; font-size: 10px; }
        th, td { border: 1px solid #333; padding: 5px 6px; text-align: center; }
        th { background: #1e40af; color: white; font-family: 'Moul', serif; font-size: 9px; }
        td.name { text-align: left; padding-left: 6px; }
        td.money { text-align: right; padding-right: 6px; }
        .footer { margin-top: 25px; display: flex; justify-content: space-around; font-family: 'Siemreap', sans-serif; font-size: 11px; }
        .signature-box { text-align: center; width: 200px; }
        .signature-line { border-top: 1px solid #333; margin-top: 50px; padding-top: 5px; }
        .footer-note { text-align: center; margin-top: 20px; font-family: 'Siemreap', sans-serif; font-size: 9px; color: #94a3b8; }
        .no-print { text-align: center; margin-top: 25px; padding-top: 15px; border-top: 1px dashed #cbd5e1; }
        .btn-print { padding: 12px 30px; font-size: 14px; cursor: pointer; background: #1e40af; color: white; border: none; border-radius: 8px; font-family: 'Siemreap', sans-serif; margin: 0 5px; }
        .btn-close { padding: 12px 30px; font-size: 14px; cursor: pointer; background: #64748b; color: white; border: none; border-radius: 8px; font-family: 'Siemreap', sans-serif; margin: 0 5px; }
        @media print { .no-print { display: none; } body { padding: 0; } }
      </style>
    </head>
    <body>
      <div class="header">
        <div class="header-left">
          <div class="logo-box">${DB.settings.companyLogo ? `<img src="${DB.settings.companyLogo}">` : ''}</div>
          <div>
            <div class="company-name-kh">ក្រុមហ៊ុន សុកន ត្រេនស្ព័ត ឯ.ក</div>
            <div class="company-name-en">SOKAN TRANSPORT PTE., LTD.</div>
          </div>
        </div>
        <div class="header-right">
          <div>ព្រះរាជាណាចក្រកម្ពុជា</div>
          <div>ជាតិ សាសនា ព្រះមហាក្សត្រ</div>
        </div>
      </div>
      
      <div class="title">របាយការណ៍កិច្ចសន្យា</div>
      <div class="subtitle">Contracts Report</div>
      
      <div class="stats-grid">
        <div class="stat-card stat-blue">
          <div class="stat-value">${stats.total}</div>
          <div class="stat-label">សរុប</div>
        </div>
        <div class="stat-card stat-green">
          <div class="stat-value">${stats.active}</div>
          <div class="stat-label">សកម្ម</div>
        </div>
        <div class="stat-card stat-red">
          <div class="stat-value">${stats.expired}</div>
          <div class="stat-label">ផុតកំណត់</div>
        </div>
        <div class="stat-card stat-purple">
          <div class="stat-value">$${stats.totalValue.toLocaleString()}</div>
          <div class="stat-label">តម្លៃសរុប</div>
        </div>
      </div>
      
      <table>
        <thead>
          <tr>
            <th>ល.រ</th>
            <th>កូដ</th>
            <th>ចំណងជើង</th>
            <th>ប្រភេទ</th>
            <th>តម្លៃ ($)</th>
            <th>ស្ថានភាព</th>
            <th>ថ្ងៃបង្កើត</th>
          </tr>
        </thead>
        <tbody>
          ${DB.contracts.map((c, idx) => `
            <tr>
              <td>${String(idx + 1).padStart(2, '0')}</td>
              <td>${escapeHtml(c.code || '')}</td>
              <td class="name">${escapeHtml(c.title || '')}</td>
              <td>${escapeHtml(getCatalogLabel(MASTER_CATALOGS.contractType, c.type))}</td>
              <td class="money">$${(c.value || 0).toFixed(2)}</td>
              <td>${escapeHtml(c.status || '')}</td>
              <td>${c.created_at ? new Date(c.created_at).toLocaleDateString('en-GB') : ''}</td>
            </tr>
          `).join('')}
        </tbody>
      </table>
      
      <div class="footer">
        <div class="signature-box">
          <div>ហត្ថលេខាអ្នករៀបចំ</div>
          <div class="signature-line"></div>
        </div>
        <div class="signature-box">
          <div>ហត្ថលេខានាយក</div>
          <div class="signature-line"></div>
        </div>
      </div>
      
      <div class="footer-note">
        បង្កើតនៅ ថ្ងៃទី ${new Date().getDate()} ខែ ${new Date().getMonth()+1} ឆ្នាំ ${new Date().getFullYear()}
      </div>
      
      <div class="no-print">
        <button onclick="window.print()" class="btn-print">🖨️ បោះពុម្ព / Save as PDF</button>
        <button onclick="window.close()" class="btn-close">✖️ បិទ</button>
      </div>
    </body>
    </html>
  `;
  
  printWindow.document.write(html);
  printWindow.document.close();
  toast('🖨️ ចុច Print ដើម្បី Save as PDF');
}
// =====================================================
// ✅ CONTRACT FORM MODAL (បន្ថែម + Import)
// =====================================================
let _contractFiles = [];

function openContractModal(id = null) {
  const c = id ? DB.contracts.find(x => x.id === id) : null;
  _contractFiles = c && Array.isArray(c.attachments) ? c.attachments.map(f => ({ ...f })) : [];

  document.getElementById('modalContainer').classList.add('modal-md');
  document.getElementById('modalContainer').classList.remove('modal-xl', 'modal-lg');
  document.getElementById('modalTitle').textContent = c ? `✏️ ${t('edit')}: ${c.code}` : t('conAdd');

  document.getElementById('modalBody').innerHTML = `
    <form onsubmit="saveContract(event, ${id || 'null'})">
      <div class="mb-4">
        <label class="text-sm font-medium">${t('conTitle')} <span class="text-red-500">*</span></label>
        <input id="c_title" class="input" value="${escapeHtml(c?.title || '')}" placeholder="${currentLang === 'km' ? 'ឧ. កិច្ចសន្យាការងារ ១ ឆ្នាំ...' : 'e.g. 1-Year Employment Contract...'}" required>
      </div>

      <div class="grid grid-cols-2 gap-4 mb-4">
        <div>
          <label class="text-sm font-medium">${t('conType')}</label>
          <select id="c_type" class="input">
            ${renderCatalogOptions(MASTER_CATALOGS.contractType, c?.type || 'Employment')}
          </select>
        </div>
        <div>
          <label class="text-sm font-medium">${t('conValue')} ($)</label>
          <input id="c_value" type="number" step="0.01" class="input" value="${c?.value ?? 0}">
        </div>
      </div>

      <div class="mb-4">
        <label class="text-sm font-medium">${t('conParty')}</label>
        <input id="c_party" class="input" value="${escapeHtml(c?.party || '')}" placeholder="${currentLang === 'km' ? 'ឈ្មោះបុគ្គលិក ឬក្រុមហ៊ុនដៃគូ...' : 'Employee or vendor name...'}">
      </div>

      <div class="grid grid-cols-2 gap-4 mb-4">
        <div>
          <label class="text-sm font-medium">${t('conStart')}</label>
          <input id="c_start_date" type="date" class="input" value="${c?.start_date || new Date().toISOString().split('T')[0]}">
        </div>
        <div>
          <label class="text-sm font-medium">${t('conEnd')}</label>
          <input id="c_end_date" type="date" class="input" value="${c?.end_date || ''}">
        </div>
      </div>

      <div class="mb-4">
        <label class="text-sm font-medium">${t('status')}</label>
        <select id="c_status" class="input">
          <option value="active" ${(c?.status || 'active') === 'active' ? 'selected' : ''}>✅ ${t('stActive')}</option>
          <option value="pending" ${c?.status === 'pending' ? 'selected' : ''}>⏳ ${t('stPending')}</option>
          <option value="expired" ${c?.status === 'expired' ? 'selected' : ''}>❌ ${t('stExpired')}</option>
          <option value="cancelled" ${c?.status === 'cancelled' ? 'selected' : ''}>🚫 ${t('stCancelled')}</option>
        </select>
      </div>

      <div class="mb-4">
        <label class="text-sm font-medium">${t('notes')}</label>
        <textarea id="c_remark" rows="2" class="input">${escapeHtml(c?.remark || '')}</textarea>
      </div>

      <div class="border-t pt-4 mt-4">
        <div class="flex items-center justify-between mb-3">
          <div>
            <h4 class="font-bold text-sm">📎 ${t('docFile')}</h4>
            <p class="text-xs text-slate-500">Excel, CSV, PDF, Word, Image · Max 10MB</p>
          </div>
          <label class="btn btn-secondary btn-sm cursor-pointer">
            📤 ${t('upload')}
            <input type="file" multiple class="hidden"
              accept=".xlsx,.xls,.csv,.pdf,.doc,.docx,.jpg,.jpeg,.png,.gif,.webp"
              onchange="handleContractImport(this)">
          </label>
        </div>

        <div class="file-drop mb-3"
          ondragover="event.preventDefault(); this.classList.add('dragover')"
          ondragleave="this.classList.remove('dragover')"
          ondrop="handleContractDrop(event)"
          onclick="this.querySelector('input').click()">
          <input type="file" multiple class="hidden"
            accept=".xlsx,.xls,.csv,.pdf,.doc,.docx,.jpg,.jpeg,.png,.gif,.webp"
            onchange="handleContractImport(this)">
          <div class="text-3xl mb-1">📤</div>
          <p class="text-xs text-slate-500">${currentLang === 'km' ? 'ចុច ឬ អូសឯកសារទម្លាក់ទីនេះ' : 'Click or drag & drop files here'}</p>
        </div>

        <div id="contract_file_list" class="space-y-2"></div>
      </div>

      <div class="flex justify-end gap-2 mt-6 pt-4 border-t">
        <button type="button" onclick="closeModal()" class="btn btn-secondary">${t('cancel')}</button>
        <button type="submit" class="btn btn-primary">💾 ${t('save')}</button>
      </div>
    </form>
  `;
  renderContractFiles();
  openModal();
}

function handleContractImport(input) {
  const files = Array.from(input.files);
  if (!files.length) return;

  files.forEach(file => {
    if (file.size > 10 * 1024 * 1024) {
      toast(`❌ ${file.name} (> 10MB)`, 'error');
      return;
    }

    const isPDF = file.type === 'application/pdf' || file.name.endsWith('.pdf');
    const isWord = file.type.includes('word') || file.name.endsWith('.doc') || file.name.endsWith('.docx');
    const isImage = file.type.startsWith('image/') || file.name.match(/\.(jpg|jpeg|png|gif|webp)$/i);
    const isExcel = file.name.endsWith('.xlsx') || file.name.endsWith('.xls') || file.name.endsWith('.csv');

    const reader = new FileReader();
    reader.onload = (e) => {
      _contractFiles.push({
        id: Date.now() + Math.random(),
        name: file.name,
        size: (file.size / 1024).toFixed(1) + ' KB',
        type: file.type || 'file',
        isPDF: isPDF,
        isWord: isWord,
        isImage: isImage,
        isExcel: isExcel,
        data: e.target.result,
        uploaded_at: new Date().toISOString()
      });

      renderContractFiles();
      toast(`✅ ${file.name}`);
    };
    reader.readAsDataURL(file);
  });

  input.value = '';
}

function handleContractDrop(event) {
  event.preventDefault();
  event.currentTarget.classList.remove('dragover');

  const files = event.dataTransfer.files;
  if (!files.length) return;

  const dt = new DataTransfer();
  Array.from(files).forEach(f => dt.items.add(f));

  const input = document.createElement('input');
  input.type = 'file';
  input.files = dt.files;
  handleContractImport(input);
}

function renderContractFiles() {
  const list = document.getElementById('contract_file_list');
  if (!list) return;

  if (_contractFiles.length === 0) {
    list.innerHTML = `<p class="text-xs text-slate-400 text-center py-2">${t('docNoDocs')}</p>`;
    return;
  }

  list.innerHTML = _contractFiles.map((f, i) => {
    let icon = '📎';
    if (f.isPDF) icon = '📕';
    else if (f.isWord) icon = '📘';
    else if (f.isImage) icon = '🖼️';
    else if (f.isExcel) icon = '📊';

    return `
      <div class="flex items-center gap-3 p-2 border rounded-lg hover:bg-slate-50">
        <div class="text-2xl">${icon}</div>
        <div class="flex-1 min-w-0">
          <div class="text-sm font-medium truncate">${escapeHtml(f.name)}</div>
          <div class="text-xs text-slate-500">${escapeHtml(f.size)}</div>
        </div>
        <button type="button" onclick="removeContractFile(${i})"
          class="text-red-600 hover:bg-red-50 px-2 py-1 rounded text-xs">🗑️</button>
      </div>
    `;
  }).join('');
}

function removeContractFile(index) {
  if (!confirm(t('deleteConfirm'))) return;
  _contractFiles.splice(index, 1);
  renderContractFiles();
  toast(`🗑️ ${t('deletedMsg')}`);
}

function saveContract(e, editId = null) {
  if (e) e.preventDefault();

  try {
    const titleEl = document.getElementById('c_title');
    if (!titleEl) {
      toast(`❌ ${t('fillRequired')}`, 'error');
      return;
    }

    const title = titleEl.value.trim();
    if (!title) {
      toast(`❌ ${t('fillRequired')}`, 'error');
      return;
    }

    const payload = {
      title: title,
      type: document.getElementById('c_type')?.value || 'Employment',
      party: document.getElementById('c_party')?.value.trim() || '',
      value: +(document.getElementById('c_value')?.value || 0),
      start_date: document.getElementById('c_start_date')?.value || '',
      end_date: document.getElementById('c_end_date')?.value || '',
      status: document.getElementById('c_status')?.value || 'active',
      remark: document.getElementById('c_remark')?.value || '',
      attachments: Array.isArray(_contractFiles) ? _contractFiles : []
    };

    if (editId) {
      const existing = DB.contracts.find(x => x.id === editId);
      if (existing) Object.assign(existing, payload);
      logAudit(currentUser.id, 'UPDATE_CONTRACT', 'contract', editId, `Updated ${title}`);
      toast(`✅ ${t('updatedMsg')}`);
    } else {
      const newId = DB.nextId.contract++;
      payload.id = newId;
      payload.code = 'CT' + String(newId).padStart(3, '0');
      payload.created_at = new Date().toISOString();
      DB.contracts.push(payload);
      logAudit(currentUser.id, 'CREATE_CONTRACT', 'contract', newId, `Created ${title}`);
      toast(`✅ ${t('addedMsg')}`);
    }

    saveDB();
    closeModal();
    renderContracts();
  } catch (err) {
    console.error('Error in saveContract:', err);
    toast('❌ ' + err.message, 'error');
  }
}

function resetContractFiles() {
  _contractFiles = [];
  renderContractFiles();
}

function viewContractAttachments(contractId) {
  const contract = DB.contracts.find(c => c.id === contractId);
  if (!contract) return;

  const attachments = contract.attachments || [];

  document.getElementById('modalContainer').classList.add('modal-lg');
  document.getElementById('modalContainer').classList.remove('modal-xl', 'modal-md');
  document.getElementById('modalTitle').textContent = `📎 ${t('docFile')} - ${contract.title}`;

  document.getElementById('modalBody').innerHTML = `
    <div class="mb-4 p-3 bg-blue-50 border border-blue-200 rounded-lg">
      <div class="font-medium text-blue-700">${escapeHtml(contract.code)} - ${escapeHtml(contract.title)}</div>
      <div class="text-xs text-blue-600">${attachments.length} ${t('docFile')}</div>
    </div>

    ${attachments.length ? `
      <div class="space-y-2">
        ${attachments.map((d, i) => {
          const icon = d.isPDF ? '📕' : d.isImage ? '🖼️' : d.isWord ? '📘' : '📄';
          return `
            <div class="flex items-center gap-3 p-3 border rounded-lg hover:bg-slate-50 transition">
              <div class="text-3xl">${icon}</div>
              <div class="flex-1 min-w-0">
                <div class="font-medium text-sm truncate">${escapeHtml(d.name)}</div>
                <div class="text-xs text-slate-500 mt-1">${escapeHtml(d.size)}</div>
              </div>
              <div class="flex gap-1">
                <button onclick="previewContractAttachment(${contractId}, ${i})" class="text-blue-600 hover:bg-blue-50 px-2 py-1 rounded text-xs" title="${escapeHtml(t('preview'))}">👁️</button>
                <a href="${d.data}" download="${escapeHtml(d.name)}" class="text-green-600 hover:bg-green-50 px-2 py-1 rounded text-xs" title="${escapeHtml(t('download'))}">⬇️</a>
                <button onclick="deleteContractAttachment(${contractId}, ${i})" class="text-red-600 hover:bg-red-50 px-2 py-1 rounded text-xs" title="${escapeHtml(t('delete'))}">🗑️</button>
              </div>
            </div>
          `;
        }).join('')}
      </div>
    ` : `
      <div class="text-center py-8 text-slate-400">
        <div class="text-4xl mb-2">📭</div>
        <p>${t('docNoDocs')}</p>
      </div>
    `}

    <div class="flex justify-end mt-6 pt-4 border-t">
      <button onclick="closeModal()" class="btn btn-secondary">${t('close')}</button>
    </div>
  `;
  openModal();
}

function previewContractAttachment(contractId, index) {
  const contract = DB.contracts.find(c => c.id === contractId);
  if (!contract) return;

  const d = (contract.attachments || [])[index];
  if (!d) return;

  const w = window.open('', '_blank');
  if (d.isPDF) {
    w.document.write(`<html><body style="margin:0;background:#1e293b;"><iframe src="${d.data}" style="width:100%;height:100vh;border:none;"></iframe></body></html>`);
  } else if (d.isImage) {
    w.document.write(`<html><body style="margin:0;background:#1e293b;display:flex;align-items:center;justify-content:center;height:100vh;"><img src="${d.data}" style="max-width:100%;max-height:100vh;"></body></html>`);
  } else {
    w.close();
    const a = document.createElement('a');
    a.href = d.data;
    a.download = d.name;
    a.click();
  }
}

function deleteContractAttachment(contractId, index) {
  const contract = DB.contracts.find(c => c.id === contractId);
  if (!contract) return;

  if (!confirm(t('deleteConfirm'))) return;

  contract.attachments.splice(index, 1);
  logAudit(currentUser.id, 'DELETE_CONTRACT_ATTACHMENT', 'contract', contractId, 'Deleted attachment');
  saveDB();
  viewContractAttachments(contractId);
  toast(`🗑️ ${t('deletedMsg')}`);
}

function deleteContract(id) {
  if (!confirm(t('deleteConfirm'))) return;
  DB.contracts = DB.contracts.filter(c => c.id !== id);
  saveDB();
  renderContracts();
  toast(`🗑️ ${t('deletedMsg')}`);
}
// =====================================================
// ✅ INVENTORY MANAGEMENT
// =====================================================
let invPage = 1;
let invLimit = 10;

function renderInventory() {
  const lowStock = DB.inventory.filter(i => i.quantity <= i.min_stock && i.quantity > 0).length;
  const outOfStock = DB.inventory.filter(i => i.quantity === 0).length;
  const totalValue = DB.inventory.reduce((s, i) => s + (i.quantity * (i.unit_price || 0)), 0);
  const totalQty = DB.inventory.reduce((s, i) => s + (i.quantity || 0), 0);
  const customCats = [...new Set(DB.inventory.map(i => i.category).filter(c => c && !getCatalogItem(INVENTORY_CATEGORIES, c)))];

  document.getElementById('pageContent').innerHTML = `
    <div class="card">
      <div class="flex flex-wrap justify-between items-center gap-3 mb-4 pb-4 border-b">
        <div>
          <h3 class="font-bold text-lg">${t('pageInventory')}</h3>
          <p class="text-xs text-slate-500 mt-1">${t('pageInventorySub')}</p>
        </div>
        <div class="flex gap-2 flex-wrap">
          <button onclick="exportInventoryReportExcel()" class="btn btn-secondary btn-sm">${t('excelBtn')}</button>
          <button onclick="exportInventoryReportPDF2()" class="btn btn-secondary btn-sm">${t('pdfBtn')}</button>
          <button onclick="openStockMovementModal()" class="btn btn-warning btn-sm">📥 ${t('invMovement')}</button>
          <button onclick="openInventoryForm()" class="btn btn-primary btn-sm">${t('invAdd')}</button>
        </div>
      </div>

      <div class="grid grid-cols-2 md:grid-cols-5 gap-3 mb-4">
        <div class="text-center p-3 bg-blue-50 rounded-lg">
          <div class="text-xl font-bold text-blue-600">${DB.inventory.length}</div>
          <div class="text-xs text-slate-500">${t('invTotalItems')}</div>
        </div>
        <div class="text-center p-3 bg-purple-50 rounded-lg">
          <div class="text-xl font-bold text-purple-600">${totalQty}</div>
          <div class="text-xs text-slate-500">${t('invQty')}</div>
        </div>
        <div class="text-center p-3 bg-green-50 rounded-lg">
          <div class="text-xl font-bold text-green-600">$${totalValue.toLocaleString()}</div>
          <div class="text-xs text-slate-500">${t('invValue')}</div>
        </div>
        <div class="text-center p-3 bg-yellow-50 rounded-lg">
          <div class="text-xl font-bold text-yellow-600">${lowStock}</div>
          <div class="text-xs text-slate-500">${t('invLowBadge')}</div>
        </div>
        <div class="text-center p-3 bg-red-50 rounded-lg">
          <div class="text-xl font-bold text-red-600">${outOfStock}</div>
          <div class="text-xs text-slate-500">${t('invOutBadge')}</div>
        </div>
      </div>

      <div class="flex flex-wrap gap-2 mb-4">
        <input id="invSearch" oninput="debounceInvFilter()"
          placeholder="🔍 ${t('search')}..."
          class="input" style="width:280px;">

        <select id="invCategoryFilter" onchange="invPage=1;filterInventory()" class="input" style="width:210px;">
          ${renderCatalogOptions(INVENTORY_CATEGORIES, '', true, `-- ${t('all')} (${t('category')}) --`)}
          ${customCats.map(c => `<option value="${escapeHtml(c)}">${escapeHtml(c)}</option>`).join('')}
        </select>

        <select id="invStatusFilter" onchange="invPage=1;filterInventory()" class="input" style="width:170px;">
          <option value="">-- ${t('all')} (${t('status')}) --</option>
          <option value="low">${t('invLowBadge')}</option>
          <option value="out">${t('invOutBadge')}</option>
          <option value="normal">${t('invNormalBadge')}</option>
        </select>
      </div>

      <div class="overflow-x-auto">
        <table class="w-full text-sm">
          <thead class="bg-slate-50 border-b-2">
            <tr>
              <th class="text-left p-2">${t('code')}</th>
              <th class="text-left p-2">${t('name')}</th>
              <th class="text-left p-2">${t('category')}</th>
              <th class="text-left p-2">${t('unit')}</th>
              <th class="text-right p-2">${t('invQty')}</th>
              <th class="text-right p-2">${t('invMin')}</th>
              <th class="text-right p-2">${t('invPrice')} ($)</th>
              <th class="text-right p-2">${t('totalValue')}</th>
              <th class="text-center p-2">${t('status')}</th>
              <th class="text-right p-2">${t('actions')}</th>
            </tr>
          </thead>
          <tbody id="invTableBody"></tbody>
        </table>
      </div>

      <div class="flex justify-between items-center mt-4" id="invPagination"></div>
    </div>
  `;

  filterInventory();
}

// =====================================================
// ✅ VEHICLE MANAGEMENT (គ្រប់គ្រងរថយន្ត)
// =====================================================
function renderVehicles() {
  const list = DB.vehicles || [];
  const goodCount = list.filter(v => normalizeVehicleStatus(v.status) === 'good').length;
  const minorCount = list.filter(v => normalizeVehicleStatus(v.status) === 'minor_issue').length;
  const brokenCount = list.filter(v => ['broken', 'in_maintenance'].includes(normalizeVehicleStatus(v.status))).length;

  document.getElementById('pageContent').innerHTML = `
    <div class="card">
      <div class="flex flex-wrap justify-between items-center gap-3 mb-4 pb-4 border-b">
        <div>
          <h3 class="font-bold text-lg">${t('pageVehicles')}</h3>
          <p class="text-xs text-slate-500 mt-1">${t('pageVehiclesSub')}</p>
        </div>
        <div class="flex gap-2 flex-wrap">
          <button onclick="exportVehiclesExcel()" class="btn btn-secondary btn-sm">${t('excelBtn')}</button>
          <button onclick="exportVehiclesPDF()" class="btn btn-secondary btn-sm">${t('pdfBtn')}</button>
          <button onclick="openVehicleForm()" class="btn btn-primary btn-sm">${t('vehAdd')}</button>
        </div>
      </div>

      <div class="grid grid-cols-2 md:grid-cols-4 gap-3 mb-4">
        <div class="text-center p-3 bg-blue-50 rounded-lg">
          <div class="text-xl font-bold text-blue-600">${list.length}</div>
          <div class="text-xs text-slate-500">${t('vehTotalReports')}</div>
        </div>
        <div class="text-center p-3 bg-green-50 rounded-lg">
          <div class="text-xl font-bold text-green-600">${goodCount}</div>
          <div class="text-xs text-slate-500">${t('vehGood')}</div>
        </div>
        <div class="text-center p-3 bg-yellow-50 rounded-lg">
          <div class="text-xl font-bold text-yellow-600">${minorCount}</div>
          <div class="text-xs text-slate-500">${t('vehMinorIssue')}</div>
        </div>
        <div class="text-center p-3 bg-red-50 rounded-lg">
          <div class="text-xl font-bold text-red-600">${brokenCount}</div>
          <div class="text-xs text-slate-500">${t('vehBroken')}</div>
        </div>
      </div>

      <div class="overflow-x-auto">
        <table class="w-full text-sm">
          <thead class="bg-slate-50 border-b-2">
            <tr>
              <th class="text-left p-2">${t('vehIssueDate')}</th>
              <th class="text-left p-2">${t('vehPlate')}</th>
              <th class="text-left p-2">${t('vehType')}</th>
              <th class="text-left p-2">${t('vehDriver')}</th>
              <th class="text-left p-2">${t('vehMaintType')}</th>
              <th class="text-center p-2">${t('status')}</th>
              <th class="text-right p-2">${t('vehCost')}</th>
              <th class="text-left p-2">${t('vehProblem')}</th>
              <th class="text-center p-2">${t('actions')}</th>
            </tr>
          </thead>
          <tbody>
            ${list.length ? list.slice().reverse().map(v => {
              const stCode = normalizeVehicleStatus(v.status);
              const stObj = getCatalogItem(MASTER_CATALOGS.vehicleStatus, stCode);
              return `
                <tr class="border-b hover:bg-slate-50">
                  <td class="p-2 text-xs whitespace-nowrap">${escapeHtml(v.maintenance_date || '-')}</td>
                  <td class="p-2 font-bold text-blue-600">${escapeHtml(v.plate_no)}</td>
                  <td class="p-2 text-xs">${escapeHtml(v.vehicle_type ? getCatalogLabel(MASTER_CATALOGS.truckType, v.vehicle_type) : '-')}</td>
                  <td class="p-2 text-xs">${escapeHtml(v.driver_name || '-')}</td>
                  <td class="p-2 text-xs">${escapeHtml(v.maint_type ? getCatalogLabel(MASTER_CATALOGS.vehicleMaintenanceType, v.maint_type) : '-')}</td>
                  <td class="p-2 text-center">
                    <span class="badge ${stObj?.badge || 'badge-gray'}">
                      ${escapeHtml(stObj ? locName(stObj) : (v.status || '-'))}
                    </span>
                  </td>
                  <td class="p-2 text-right text-red-600 font-medium">$${(v.cost || 0).toFixed(2)}</td>
                  <td class="p-2 text-xs">${escapeHtml(v.note || '-')}${v.odometer ? ` <span class="text-slate-400">(${Number(v.odometer).toLocaleString()} km)</span>` : ''}</td>
                  <td class="p-2 text-center whitespace-nowrap">
                    <button onclick="openVehicleForm(${v.id})" class="text-amber-600 hover:bg-amber-50 px-2 py-1 rounded text-xs" title="${escapeHtml(t('edit'))}">✏️</button>
                    <button onclick="deleteVehicle(${v.id})" class="text-red-500 hover:bg-red-50 px-2 py-1 rounded text-xs" title="${escapeHtml(t('delete'))}">🗑️</button>
                  </td>
                </tr>
              `;
            }).join('') : `<tr><td colspan="9" class="text-center p-8 text-slate-400">${t('empNoData')}</td></tr>`}
          </tbody>
        </table>
      </div>
    </div>
  `;
}

function openVehicleForm(id = null) {
  const v = id ? (DB.vehicles || []).find(x => x.id === id) : null;
  document.getElementById('modalTitle').textContent = v ? `✏️ ${t('edit')}: ${v.plate_no}` : t('vehAdd');
  document.getElementById('modalContainer').classList.add('modal-md');
  document.getElementById('modalContainer').classList.remove('modal-xl', 'modal-lg');

  const activeEmps = DB.employees.filter(e => e.status === 'active');
  const driverHasCustom = v?.driver_name && !activeEmps.some(e => e.full_name === v.driver_name);

  document.getElementById('modalBody').innerHTML = `
    <form onsubmit="saveVehicle(event, ${id || 'null'})">
      <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <label class="text-sm font-medium">${t('vehPlate')} <span class="text-red-500">*</span></label>
          <input id="v_plate" class="input" value="${escapeHtml(v?.plate_no || '')}" placeholder="e.g. 2A-1234" required>
        </div>

        <div>
          <label class="text-sm font-medium">${t('vehType')}</label>
          <select id="v_type" class="input">
            ${renderCatalogOptions(MASTER_CATALOGS.truckType, v?.vehicle_type || '', false, t('selectPrompt'))}
          </select>
        </div>

        <div>
          <label class="text-sm font-medium">${t('vehDriver')} <span class="text-red-500">*</span></label>
          <select id="v_driver" class="input" required>
            <option value="">${t('selectPrompt')}</option>
            ${driverHasCustom ? `<option value="${escapeHtml(v.driver_name)}" selected>${escapeHtml(v.driver_name)}</option>` : ''}
            ${activeEmps.map(e => `<option value="${escapeHtml(e.full_name)}" ${v?.driver_name === e.full_name ? 'selected' : ''}>${escapeHtml(e.full_name)} (${escapeHtml(getPosName(e.position_id))})</option>`).join('')}
          </select>
        </div>

        <div>
          <label class="text-sm font-medium">${t('vehIssueDate')} <span class="text-red-500">*</span></label>
          <input id="v_date" type="date" class="input" value="${v?.maintenance_date || new Date().toISOString().split('T')[0]}" required>
        </div>

        <div>
          <label class="text-sm font-medium">${t('vehMaintType')}</label>
          <select id="v_maint_type" class="input">
            ${renderCatalogOptions(MASTER_CATALOGS.vehicleMaintenanceType, v?.maint_type || 'daily_check')}
          </select>
        </div>

        <div>
          <label class="text-sm font-medium">${t('status')}</label>
          <select id="v_status" class="input">
            ${renderCatalogOptions(MASTER_CATALOGS.vehicleStatus, normalizeVehicleStatus(v?.status || 'good'))}
          </select>
        </div>

        <div>
          <label class="text-sm font-medium">${t('vehOdometer')}</label>
          <input id="v_odometer" type="number" min="0" class="input" value="${v?.odometer || ''}" placeholder="e.g. 125400">
        </div>

        <div>
          <label class="text-sm font-medium">${t('vehCost')}</label>
          <input id="v_cost" type="number" step="0.01" class="input" value="${v?.cost ?? 0}">
        </div>

        <div class="col-span-1 md:col-span-2">
          <label class="text-sm font-medium">${t('vehProblem')}</label>
          <textarea id="v_note" rows="3" class="input" placeholder="${currentLang === 'km' ? 'ឧ. បូមខ្យល់កង់, ប្តូរប្រេងម៉ាស៊ីន, ពិនិត្យហ្វ្រាំង...' : 'e.g. Tire check, oil change, brake inspection...'}">${escapeHtml(v?.note || '')}</textarea>
        </div>
      </div>

      <div class="flex justify-end gap-2 mt-6 pt-4 border-t">
        <button type="button" onclick="closeModal()" class="btn btn-secondary">${t('cancel')}</button>
        <button type="submit" class="btn btn-primary">💾 ${t('save')}</button>
      </div>
    </form>
  `;
  openModal();
}

function saveVehicle(e, editId = null) {
  if (e) e.preventDefault();

  const plate = document.getElementById('v_plate').value.trim();
  const driver = document.getElementById('v_driver').value;

  if (!plate || !driver) return toast(`❌ ${t('fillRequired')}`, 'error');

  const payload = {
    plate_no: plate,
    vehicle_type: document.getElementById('v_type')?.value || '',
    driver_name: driver,
    maintenance_date: document.getElementById('v_date').value,
    maint_type: document.getElementById('v_maint_type')?.value || 'daily_check',
    odometer: +document.getElementById('v_odometer')?.value || 0,
    status: normalizeVehicleStatus(document.getElementById('v_status').value),
    cost: +document.getElementById('v_cost').value || 0,
    note: document.getElementById('v_note').value.trim()
  };

  if (editId) {
    const existing = DB.vehicles.find(v => v.id === editId);
    if (existing) Object.assign(existing, payload);
    logAudit(currentUser.id, 'UPDATE_VEHICLE', 'vehicles', editId, `Updated ${plate}`);
    toast(`✅ ${t('updatedMsg')}`);
  } else {
    const newId = DB.nextId.vehicle++;
    DB.vehicles.push({ id: newId, ...payload });
    logAudit(currentUser.id, 'CREATE_VEHICLE', 'vehicles', newId, `Recorded ${plate}`);
    toast(`✅ ${t('savedMsg')}`);
  }

  saveDB();
  closeModal();
  renderVehicles();
}

function deleteVehicle(id) {
  if (!confirm(t('deleteConfirm'))) return;
  DB.vehicles = DB.vehicles.filter(v => v.id !== id);
  saveDB();
  renderVehicles();
  toast(`🗑️ ${t('deletedMsg')}`);
}

function exportVehiclesExcel() {
  if (!DB.vehicles || DB.vehicles.length === 0) {
    return toast(`❌ ${t('empNoData')}`, 'error');
  }

  const data = DB.vehicles.map(v => ({
    [t('vehIssueDate')]: v.maintenance_date || '-',
    [t('vehPlate')]: v.plate_no || '-',
    [t('vehType')]: v.vehicle_type ? getCatalogLabel(MASTER_CATALOGS.truckType, v.vehicle_type) : '-',
    [t('vehDriver')]: v.driver_name || '-',
    [t('vehMaintType')]: v.maint_type ? getCatalogLabel(MASTER_CATALOGS.vehicleMaintenanceType, v.maint_type) : '-',
    [t('vehOdometer')]: v.odometer || 0,
    [t('status')]: getCatalogLabel(MASTER_CATALOGS.vehicleStatus, normalizeVehicleStatus(v.status)),
    [t('vehCost')]: v.cost || 0,
    [t('vehProblem')]: v.note || '-'
  }));

  exportXLSX(data, 'Vehicle_Daily_Check');
}

// =====================================================
// ✅ EXPORT VEHICLES - PDF (Khmer Fonts)
// =====================================================
function exportVehiclesPDF() {
  if (!DB.vehicles || DB.vehicles.length === 0) {
    return toast('❌ គ្មានទិន្នន័យ', 'error');
  }

  const printWindow = window.open('', '_blank');
  if (!printWindow) return toast('❌ Browser បិទ Popup', 'error');

  const html = `
    <!DOCTYPE html>
    <html lang="km">
    <head>
      <meta charset="UTF-8">
      <title>Vehicle Maintenance Report</title>
      <link href="https://fonts.googleapis.com/css2?family=Moul&family=Siemreap&display=swap" rel="stylesheet">
      <style>
        @page { size: A4 landscape; margin: 8mm; }
        * { box-sizing: border-box; }
        body { font-family: 'Siemreap', sans-serif; margin: 0; padding: 15px; color: #1e293b; font-size: 11px; }
        
        .header { display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 12px; padding-bottom: 10px; border-bottom: 2px solid #1e40af; min-height: 90px; }
        .header-left { display: flex; flex-direction: column; align-items: center; text-align: center; width: 220px; }
        .logo-box { width: 65px; height: 65px; display: flex; align-items: center; justify-content: center; margin-bottom: 5px; }
        .logo-box img { width: 100%; height: 100%; object-fit: contain; }
        .company-name-kh { font-family: 'Moul', serif; font-size: 11px; color: #1e40af; margin: 0; line-height: 1.5; }
        .company-name-en { font-family: 'Moul', serif; font-size: 9px; color: #1e40af; margin: 3px 0 0; }
        .header-right { text-align: center; font-family: 'Moul', serif; font-size: 12px; line-height: 1.8; color: #1e40af; padding-top: 6px; }
        
        .title { font-family: 'Moul', serif; font-size: 16px; margin: 12px 0 3px; text-align: center; color: #1e40af; }
        .subtitle { font-family: 'Moul', serif; font-size: 11px; margin: 0 0 15px; text-align: center; color: #1e40af; }
        
        table { width: 100%; border-collapse: collapse; font-family: 'Siemreap', sans-serif; font-size: 10px; }
        th, td { border: 1px solid #333; padding: 5px 8px; text-align: center; vertical-align: middle; word-wrap: break-word; }
        th { background: #1e40af; color: white; font-family: 'Moul', serif; font-size: 9px; line-height: 1.4; }
        td.name { text-align: left; padding-left: 8px; }
        
        .footer { margin-top: 25px; display: flex; justify-content: space-around; font-family: 'Siemreap', sans-serif; font-size: 11px; }
        .signature-box { text-align: center; width: 200px; }
        .signature-line { border-top: 1px solid #333; margin-top: 50px; padding-top: 5px; }
        .footer-note { text-align: center; margin-top: 20px; font-family: 'Siemreap', sans-serif; font-size: 9px; color: #94a3b8; }
        
        .no-print { text-align: center; margin-top: 25px; padding-top: 15px; border-top: 1px dashed #cbd5e1; }
        .btn-print { padding: 12px 30px; font-size: 14px; cursor: pointer; background: #1e40af; color: white; border: none; border-radius: 8px; font-family: 'Siemreap', sans-serif; margin: 0 5px; }
        .btn-close { padding: 12px 30px; font-size: 14px; cursor: pointer; background: #64748b; color: white; border: none; border-radius: 8px; font-family: 'Siemreap', sans-serif; margin: 0 5px; }
        @media print { .no-print { display: none; } body { padding: 0; } }
      </style>
    </head>
    <body>
      <div class="header">
        <div class="header-left">
          <div class="logo-box">${DB.settings.companyLogo ? `<img src="${DB.settings.companyLogo}">` : ''}</div>
          <div>
            <div class="company-name-kh">ក្រុមហ៊ុន សុកន ត្រេនស្ព័ត ឯ.ក</div>
            <div class="company-name-en">SOKAN TRANSPORT PTE., LTD.</div>
          </div>
        </div>
        <div class="header-right">
          <div>ព្រះរាជាណាចក្រកម្ពុជា</div>
          <div>ជាតិ សាសនា ព្រះមហាក្សត្រ</div>
        </div>
      </div>
      
      <div class="title">របាយការណ៍កំណត់ត្រាការថែទាំរថយន្ត</div>
      <div class="subtitle">Vehicle Maintenance Report - គិតត្រឹមថ្ងៃទី ${new Date().getDate()} ខែ ${new Date().getMonth()+1} ឆ្នាំ ${new Date().getFullYear()}</div>
      
      <table>
        <thead>
          <tr>
            <th style="width: 5%;">ល.រ</th>
            <th style="width: 12%;">ថ្ងៃខែឆ្នាំ</th>
            <th style="width: 15%;">លេខឡាន</th>
            <th style="width: 20%;">អ្នកបើកបរ (តៃកុង)</th>
            <th style="width: 10%;">ស្ថានភាព</th>
            <th style="width: 10%;">ចំណាយ ($)</th>
            <th>ការងារដែលបានធ្វើ / ចំណាំ</th>
          </tr>
        </thead>
        <tbody>
          ${DB.vehicles.map((v, idx) => `
            <tr>
              <td>${String(idx + 1).padStart(2, '0')}</td>
              <td>${v.maintenance_date || '-'}</td>
              <td class="name font-bold">${escapeHtml(v.plate_no)}</td>
              <td class="name">${escapeHtml(v.driver_name || '-')}</td>
              <td>${escapeHtml(getCatalogLabel(MASTER_CATALOGS.vehicleStatus, normalizeVehicleStatus(v.status)))}</td>
              <td>$${(v.cost || 0).toFixed(2)}</td>
              <td class="name">${escapeHtml(v.note || '-')}</td>
            </tr>
          `).join('')}
        </tbody>
      </table>
      
      <div class="footer">
        <div class="signature-box"><div>ហត្ថលេខាអ្នករៀបចំ</div><div class="signature-line"></div></div>
        <div class="signature-box"><div>ហត្ថលេខានាយក</div><div class="signature-line"></div></div>
      </div>
      <div class="footer-note">បង្កើតនៅ ថ្ងៃទី ${new Date().getDate()} ខែ ${new Date().getMonth()+1} ឆ្នាំ ${new Date().getFullYear()}</div>
      
      <div class="no-print">
        <button onclick="window.print()" class="btn-print">🖨️ បោះពុម្ព / Save as PDF</button>
        <button onclick="window.close()" class="btn-close">✖️ បិទ</button>
      </div>
    </body>
    </html>
  `;

  printWindow.document.write(html);
  printWindow.document.close();
  toast('🖨️ ចុច Print ដើម្បី Save as PDF');
}
 

const debounceInvFilter = debounce(() => { invPage = 1; filterInventory(); }, 250);

function filterInventory() {
  const q = (document.getElementById('invSearch')?.value || '').toLowerCase();
  const cat = document.getElementById('invCategoryFilter')?.value || '';
  const status = document.getElementById('invStatusFilter')?.value || '';

  const list = DB.inventory.filter(i => {
    const matchQ = !q ||
      (i.code || '').toLowerCase().includes(q) ||
      (i.name || '').toLowerCase().includes(q) ||
      (i.name_km || '').toLowerCase().includes(q) ||
      (i.name_en || '').toLowerCase().includes(q);
    const matchCat = !cat || i.category === cat;

    let matchStatus = true;
    if (status === 'low') matchStatus = i.quantity <= i.min_stock && i.quantity > 0;
    else if (status === 'out') matchStatus = i.quantity === 0;
    else if (status === 'normal') matchStatus = i.quantity > i.min_stock;

    return matchQ && matchCat && matchStatus;
  });

  const total = list.length;
  const totalPages = Math.max(1, Math.ceil(total / invLimit));
  if (invPage > totalPages) invPage = totalPages;
  const start = (invPage - 1) * invLimit;
  const paginated = list.slice(start, start + invLimit);

  document.getElementById('invTableBody').innerHTML = paginated.map(i => {
    let badgeHtml = '';
    if (i.quantity === 0) {
      badgeHtml = `<span class="badge badge-red">${t('invOutBadge')}</span>`;
    } else if (i.quantity <= i.min_stock) {
      badgeHtml = `<span class="badge badge-yellow">${t('invLowBadge')}</span>`;
    } else {
      badgeHtml = `<span class="badge badge-green">${t('invNormalBadge')}</span>`;
    }

    const totalValue = i.quantity * (i.unit_price || 0);
    const catItem = getCatalogItem(INVENTORY_CATEGORIES, i.category);
    const catText = catItem ? `${catItem.icon ? catItem.icon + ' ' : ''}${locName(catItem)}` : (i.category || '-');
    const unitText = getCatalogLabel(INVENTORY_UNITS, i.unit, i.unit || '-');

    return `
      <tr class="border-b hover:bg-slate-50 ${i.quantity === 0 ? 'bg-red-50' : i.quantity <= i.min_stock ? 'bg-yellow-50' : ''}">
        <td class="p-2 font-mono text-xs text-blue-600 font-bold">${escapeHtml(i.code || '')}</td>
        <td class="p-2 font-medium">${escapeHtml(locName(i))}</td>
        <td class="p-2 text-xs">${escapeHtml(catText)}</td>
        <td class="p-2 text-xs">${escapeHtml(unitText)}</td>
        <td class="p-2 text-right font-bold ${i.quantity <= i.min_stock ? 'text-red-600' : ''}">${i.quantity}</td>
        <td class="p-2 text-right text-slate-400 text-xs">${i.min_stock}</td>
        <td class="p-2 text-right">$${(i.unit_price || 0).toFixed(2)}</td>
        <td class="p-2 text-right font-bold text-green-600">$${totalValue.toFixed(2)}</td>
        <td class="p-2 text-center">${badgeHtml}</td>
        <td class="p-2 text-right whitespace-nowrap">
          <button onclick="openStockMovementModal(${i.id})" class="text-green-600 hover:bg-green-50 px-2 py-1 rounded text-xs" title="${escapeHtml(t('invMovement'))}">📥</button>
          <button onclick="viewStockMovement(${i.id})" class="text-blue-600 hover:bg-blue-50 px-2 py-1 rounded text-xs" title="${escapeHtml(t('view'))}">📜</button>
          <button onclick="openInventoryForm(${i.id})" class="text-amber-600 hover:bg-amber-50 px-2 py-1 rounded text-xs" title="${escapeHtml(t('edit'))}">✏️</button>
          <button onclick="deleteInventory(${i.id})" class="text-red-600 hover:bg-red-50 px-2 py-1 rounded text-xs" title="${escapeHtml(t('delete'))}">🗑️</button>
        </td>
      </tr>
    `;
  }).join('') || `<tr><td colspan="10" class="text-center p-8 text-slate-400">${t('empNoData')}</td></tr>`;

  let pag = `<div class="text-sm text-slate-500">${t('empShowing')} ${total ? start + 1 : 0}-${Math.min(start + invLimit, total)} ${t('empOf')} ${total}</div><div class="pagination">`;
  pag += `<button onclick="invPage=1;filterInventory()" ${invPage === 1 ? 'disabled' : ''}>«</button>`;
  pag += `<button onclick="invPage=${invPage - 1};filterInventory()" ${invPage === 1 ? 'disabled' : ''}>‹</button>`;
  for (let idx = 1; idx <= totalPages; idx++) {
    if (idx === 1 || idx === totalPages || Math.abs(idx - invPage) <= 1) {
      pag += `<button onclick="invPage=${idx};filterInventory()" class="${invPage === idx ? 'active' : ''}">${idx}</button>`;
    } else if (idx === invPage - 2 || idx === invPage + 2) {
      pag += `<span>...</span>`;
    }
  }
  pag += `<button onclick="invPage=${invPage + 1};filterInventory()" ${invPage === totalPages ? 'disabled' : ''}>›</button>`;
  pag += `<button onclick="invPage=${totalPages};filterInventory()" ${invPage === totalPages ? 'disabled' : ''}>»</button>`;
  pag += '</div>';
  document.getElementById('invPagination').innerHTML = pag;
}

function openInventoryForm(id) {
  const i = id ? DB.inventory.find(x => x.id === id) : {};

  document.getElementById('modalContainer').classList.add('modal-md');
  document.getElementById('modalContainer').classList.remove('modal-xl', 'modal-lg');
  document.getElementById('modalTitle').textContent = id ? `✏️ ${t('edit')}: ${locName(i)}` : t('invAdd');

  document.getElementById('modalBody').innerHTML = `
    <form onsubmit="saveInventoryForm(event, ${id || 'null'})">
      <div class="grid grid-cols-2 gap-4">
        <div>
          <label class="text-sm font-medium">${t('name')} (ខ្មែរ) <span class="text-red-500">*</span></label>
          <input id="inv_name_km" class="input" value="${escapeHtml(i.name_km || i.name || '')}" required>
        </div>
        <div>
          <label class="text-sm font-medium">${t('name')} (English)</label>
          <input id="inv_name_en" class="input" value="${escapeHtml(i.name_en || '')}">
        </div>
        <div>
          <label class="text-sm font-medium">${t('category')}</label>
          <select id="inv_category" class="input">
            ${renderCatalogOptions(INVENTORY_CATEGORIES, i.category || 'General', true)}
          </select>
        </div>
        <div>
          <label class="text-sm font-medium">${t('unit')}</label>
          <select id="inv_unit" class="input">
            ${renderCatalogOptions(INVENTORY_UNITS, i.unit || 'Piece')}
          </select>
        </div>
        <div>
          <label class="text-sm font-medium">${t('invQty')}</label>
          <input id="inv_qty" type="number" class="input" value="${i.quantity ?? 0}" ${id ? 'disabled' : ''}>
          ${id ? `<p class="text-xs text-slate-500 mt-1">${t('invMovement')}</p>` : ''}
        </div>
        <div>
          <label class="text-sm font-medium">${t('invMin')}</label>
          <input id="inv_min" type="number" class="input" value="${i.min_stock ?? 10}">
        </div>
        <div>
          <label class="text-sm font-medium">${t('invMax')}</label>
          <input id="inv_max" type="number" class="input" value="${i.max_stock ?? 100}">
        </div>
        <div>
          <label class="text-sm font-medium">${t('invPrice')} ($)</label>
          <input id="inv_price" type="number" step="0.01" class="input" value="${i.unit_price ?? 0}">
        </div>
        <div class="col-span-2">
          <label class="text-sm font-medium">${t('location')}</label>
          <select id="inv_location" class="input">
            <option value="">${t('selectPrompt')}</option>
            ${DB.assetLocations.filter(l => l.type === 'warehouse' || l.type === 'branch').map(l =>
              `<option value="${l.id}" ${i.location_id === l.id ? 'selected' : ''}>${escapeHtml(locName(l))}</option>`
            ).join('')}
          </select>
        </div>
      </div>
      <div class="flex justify-end gap-2 mt-6 pt-4 border-t">
        <button type="button" onclick="closeModal()" class="btn btn-secondary">${t('cancel')}</button>
        <button type="submit" class="btn btn-primary">💾 ${t('save')}</button>
      </div>
    </form>
  `;
  openModal();
}

function saveInventoryForm(e, id) {
  e.preventDefault();

  const nameKm = document.getElementById('inv_name_km').value.trim();
  const nameEn = document.getElementById('inv_name_en').value.trim();
  const name = nameKm || nameEn;
  if (!name) {
    toast(`❌ ${t('fillRequired')}`, 'error');
    return;
  }

  const locationId = +document.getElementById('inv_location').value || null;
  const location = locationId ? DB.assetLocations.find(l => l.id === locationId) : null;

  const data = {
    name: name,
    name_km: nameKm || nameEn,
    name_en: nameEn || nameKm,
    category: document.getElementById('inv_category').value,
    unit: document.getElementById('inv_unit').value,
    min_stock: +document.getElementById('inv_min').value || 0,
    max_stock: +document.getElementById('inv_max').value || 0,
    reorder_level: +document.getElementById('inv_min').value || 0,
    unit_price: +document.getElementById('inv_price').value || 0,
    location_id: locationId,
    location_name: location ? locName(location) : ''
  };

  if (id) {
    const existing = DB.inventory.find(i => i.id === id);
    if (existing) Object.assign(existing, data);
    logAudit(currentUser.id, 'UPDATE_INVENTORY', 'inventory', id, `Updated ${name}`);
    toast(`✅ ${t('updatedMsg')}`);
  } else {
    const newId = DB.nextId.inv++;
    data.id = newId;
    data.code = 'INV' + String(newId).padStart(3, '0');
    data.quantity = +document.getElementById('inv_qty').value || 0;
    data.opening_stock = data.quantity;
    data.status = data.quantity === 0 ? 'out' : data.quantity <= data.min_stock ? 'low' : 'normal';
    data.created_at = new Date().toISOString();
    DB.inventory.push(data);

    if (data.quantity > 0) {
      DB.inventoryMovements.push({
        id: DB.nextId.invMovement++,
        item_id: newId,
        code: data.code,
        name: data.name,
        type: 'opening',
        quantity: data.quantity,
        before_qty: 0,
        after_qty: data.quantity,
        note: 'Opening Stock',
        user_id: currentUser.id,
        created_at: new Date().toISOString()
      });
    }

    logAudit(currentUser.id, 'CREATE_INVENTORY', 'inventory', newId, `Created ${name}`);
    toast(`✅ ${t('addedMsg')}`);
  }

  saveDB();
  closeModal();
  renderInventory();
}

function deleteInventory(id) {
  const i = DB.inventory.find(x => x.id === id);
  if (!i) return;
  if (!confirm(`${t('deleteConfirm')} (${locName(i)})`)) return;

  DB.inventory = DB.inventory.filter(x => x.id !== id);
  logAudit(currentUser.id, 'DELETE_INVENTORY', 'inventory', id, `Deleted ${i.name}`);
  saveDB();
  renderInventory();
  toast(`🗑️ ${t('deletedMsg')}`);
}

function openStockMovementModal(itemId) {
  const items = DB.inventory;

  if (!items || items.length === 0) {
    toast(`❌ ${t('empNoData')}`, 'error');
    return;
  }

  document.getElementById('modalContainer').classList.add('modal-md');
  document.getElementById('modalContainer').classList.remove('modal-xl', 'modal-lg');
  document.getElementById('modalTitle').textContent = `📥 ${t('invMovement')}`;

  document.getElementById('modalBody').innerHTML = `
    <form onsubmit="saveStockMovement(event)">
      <div class="space-y-4">
        <div>
          <label class="text-sm font-medium">${t('name')} <span class="text-red-500">*</span></label>
          <select id="mov_item" class="input" required onchange="updateStockPreview()">
            <option value="">${t('selectPrompt')}</option>
            ${items.map(i => `
              <option value="${i.id}" data-qty="${i.quantity}" ${itemId === i.id ? 'selected' : ''}>
                ${escapeHtml(i.code)} - ${escapeHtml(locName(i))} (${i.quantity} ${escapeHtml(getCatalogLabel(INVENTORY_UNITS, i.unit, i.unit || ''))})
              </option>
            `).join('')}
          </select>
        </div>

        <div class="grid grid-cols-2 gap-3">
          <div>
            <label class="text-sm font-medium">${t('invMovementType')} <span class="text-red-500">*</span></label>
            <select id="mov_type" class="input" required onchange="updateStockPreview()">
              ${renderCatalogOptions(STOCK_MOVEMENT_TYPES.filter(x => x.code !== 'opening'), 'in')}
            </select>
          </div>
          <div>
            <label class="text-sm font-medium">${t('invReference')}</label>
            <input id="mov_ref" class="input" placeholder="PO / REQ / REF...">
          </div>
        </div>

        <div>
          <label class="text-sm font-medium">${t('invQty')} <span class="text-red-500">*</span></label>
          <input id="mov_qty" type="number" min="1" class="input" required oninput="updateStockPreview()">
        </div>

        <div class="p-3 bg-blue-50 rounded-lg">
          <div class="flex justify-between text-sm">
            <span class="text-slate-600">${currentLang === 'km' ? 'នៅសល់បច្ចុប្បន្ន:' : 'Current Stock:'}</span>
            <span class="font-bold" id="prevQty">0</span>
          </div>
          <div class="flex justify-between text-sm mt-1">
            <span class="text-slate-600">${currentLang === 'km' ? 'បន្ទាប់ពី:' : 'After Movement:'}</span>
            <span class="font-bold text-green-600" id="newQty">0</span>
          </div>
        </div>

        <div>
          <label class="text-sm font-medium">${t('notes')}</label>
          <textarea id="mov_note" rows="2" class="input"></textarea>
        </div>

        <div>
          <label class="text-sm font-medium">${t('employee')}</label>
          <select id="mov_person" class="input">
            <option value="">-- ${t('none')} --</option>
            ${DB.employees.filter(e => e.status === 'active').map(e =>
              `<option value="${e.id}">${escapeHtml(e.full_name)}</option>`
            ).join('')}
          </select>
        </div>
      </div>

      <div class="flex justify-end gap-2 mt-6 pt-4 border-t">
        <button type="button" onclick="closeModal()" class="btn btn-secondary">${t('cancel')}</button>
        <button type="submit" class="btn btn-primary">💾 ${t('save')}</button>
      </div>
    </form>
  `;
  openModal();

  if (itemId) {
    updateStockPreview();
  }
}

function updateStockPreview() {
  const itemId = +document.getElementById('mov_item').value;
  const qty = +document.getElementById('mov_qty').value || 0;
  const type = document.getElementById('mov_type').value;

  const item = DB.inventory.find(i => i.id === itemId);
  if (!item) {
    document.getElementById('prevQty').textContent = '0';
    document.getElementById('newQty').textContent = '0';
    return;
  }

  let newQty = item.quantity;
  if (type === 'in' || type === 'return') newQty += qty;
  else if (type === 'out' || type === 'transfer' || type === 'damaged') newQty -= qty;
  else if (type === 'adjustment') newQty = qty;

  document.getElementById('prevQty').textContent = item.quantity;
  document.getElementById('newQty').textContent = newQty;
  document.getElementById('newQty').className = newQty < 0 ? 'font-bold text-red-600' : 'font-bold text-green-600';
}

function saveStockMovement(e) {
  e.preventDefault();

  const itemId = +document.getElementById('mov_item').value;
  const type = document.getElementById('mov_type').value;
  const qty = +document.getElementById('mov_qty').value;
  const ref = document.getElementById('mov_ref')?.value.trim() || '';
  const note = document.getElementById('mov_note').value.trim();
  const personId = +document.getElementById('mov_person').value || null;

  if (!itemId || !qty) {
    toast(`❌ ${t('fillRequired')}`, 'error');
    return;
  }

  const item = DB.inventory.find(i => i.id === itemId);
  if (!item) return;

  const beforeQty = item.quantity;
  let afterQty = beforeQty;

  if (type === 'in' || type === 'return') afterQty = beforeQty + qty;
  else if (type === 'out' || type === 'transfer' || type === 'damaged') afterQty = beforeQty - qty;
  else if (type === 'adjustment') afterQty = qty;

  if (afterQty < 0) {
    toast(`❌ ${t('invOutBadge')}`, 'error');
    return;
  }

  item.quantity = afterQty;
  item.status = afterQty === 0 ? 'out' : afterQty <= item.min_stock ? 'low' : 'normal';

  DB.inventoryMovements.push({
    id: DB.nextId.invMovement++,
    item_id: itemId,
    code: item.code,
    name: locName(item),
    type: type,
    reference: ref,
    quantity: qty,
    before_qty: beforeQty,
    after_qty: afterQty,
    note: note,
    person_id: personId,
    person_name: personId ? DB.employees.find(emp => emp.id === personId)?.full_name : null,
    user_id: currentUser.id,
    created_at: new Date().toISOString()
  });

  logAudit(currentUser.id, 'STOCK_MOVEMENT', 'inventory', itemId, `${type} ${qty} ${locName(item)}`);
  saveDB();
  closeModal();
  renderInventory();
  toast(`✅ ${getCatalogLabel(STOCK_MOVEMENT_TYPES, type)} · ${t('savedMsg')}`);
}

function viewStockMovement(itemId) {
  const item = DB.inventory.find(i => i.id === itemId);
  if (!item) return;

  const movements = DB.inventoryMovements.filter(m => m.item_id === itemId).reverse();

  document.getElementById('modalContainer').classList.add('modal-lg');
  document.getElementById('modalContainer').classList.remove('modal-xl', 'modal-md');
  document.getElementById('modalTitle').textContent = `📜 ${t('invMovement')}: ${locName(item)}`;

  document.getElementById('modalBody').innerHTML = `
    <div class="p-3 bg-blue-50 rounded-lg mb-4">
      <div class="grid grid-cols-3 gap-3 text-sm">
        <div>
          <div class="text-slate-500 text-xs">${t('code')}</div>
          <div class="font-bold">${escapeHtml(item.code)}</div>
        </div>
        <div>
          <div class="text-slate-500 text-xs">${t('name')}</div>
          <div class="font-bold">${escapeHtml(locName(item))}</div>
        </div>
        <div>
          <div class="text-slate-500 text-xs">${t('invQty')}</div>
          <div class="font-bold text-green-600">${item.quantity} ${escapeHtml(getCatalogLabel(INVENTORY_UNITS, item.unit, item.unit || ''))}</div>
        </div>
      </div>
    </div>

    <table class="w-full text-sm">
      <thead class="bg-slate-50">
        <tr>
          <th class="text-left p-2">${t('date')}</th>
          <th class="text-center p-2">${t('invMovementType')}</th>
          <th class="text-right p-2">${t('invQty')}</th>
          <th class="text-right p-2">${currentLang === 'km' ? 'មុន' : 'Before'}</th>
          <th class="text-right p-2">${currentLang === 'km' ? 'ក្រោយ' : 'After'}</th>
          <th class="text-left p-2">${t('notes')}</th>
        </tr>
      </thead>
      <tbody>
        ${movements.length ? movements.map(m => {
          const typeLabel = getCatalogLabel(STOCK_MOVEMENT_TYPES, m.type, m.type);
          const isSub = m.type === 'out' || m.type === 'transfer' || m.type === 'damaged';
          const typeClass = (m.type === 'in' || m.type === 'return') ? 'text-green-600' : isSub ? 'text-red-600' : 'text-blue-600';
          return `
            <tr class="border-b">
              <td class="p-2 text-xs">${new Date(m.created_at).toLocaleString(getDateLocale())}</td>
              <td class="p-2 text-center text-xs ${typeClass}">${escapeHtml(typeLabel)}</td>
              <td class="p-2 text-right font-bold ${typeClass}">${isSub ? '-' : '+'}${m.quantity}</td>
              <td class="p-2 text-right text-slate-500">${m.before_qty}</td>
              <td class="p-2 text-right font-bold">${m.after_qty}</td>
              <td class="p-2 text-xs text-slate-600">${escapeHtml((m.reference ? `[${m.reference}] ` : '') + (m.note || '-'))}</td>
            </tr>
          `;
        }).join('') : `<tr><td colspan="6" class="text-center p-8 text-slate-400">${t('empNoData')}</td></tr>`}
      </tbody>
    </table>

    <div class="flex justify-end mt-6 pt-4 border-t">
      <button onclick="closeModal()" class="btn btn-secondary">${t('close')}</button>
    </div>
  `;
  openModal();
}

function exportInventoryReportExcel() {
  if (!DB.inventory.length) {
    toast(`❌ ${t('empNoData')}`, 'error');
    return;
  }

  const headerRow = [
    t('code'), t('name'), t('category'), t('unit'), t('invQty'),
    t('invMin'), t('invMax'), `${t('invPrice')} ($)`, `${t('totalValue')} ($)`, t('location'), t('status')
  ];

  const dataRows = DB.inventory.map(i => {
    let status = t('invNormalBadge');
    if (i.quantity === 0) status = t('invOutBadge');
    else if (i.quantity <= i.min_stock) status = t('invLowBadge');

    return [
      i.code || '',
      locName(i),
      getCatalogLabel(INVENTORY_CATEGORIES, i.category),
      getCatalogLabel(INVENTORY_UNITS, i.unit),
      i.quantity || 0,
      i.min_stock || 0,
      i.max_stock || 0,
      (i.unit_price || 0).toFixed(2),
      (i.quantity * (i.unit_price || 0)).toFixed(2),
      i.location_name || '',
      status
    ];
  });

  const wsData = [
    [DB.settings.companyName || 'ក្រុមហ៊ុន សុកន ត្រេនស្ព័ត ឯ.ក'],
    [DB.settings.companyNameEn || 'SOKAN TRANSPORT PTE., LTD.'],
    [t('pageInventory')],
    [`${t('total')}: ${DB.inventory.length} | ${t('invValue')}: $${DB.inventory.reduce((s, i) => s + (i.quantity * (i.unit_price || 0)), 0).toFixed(2)}`],
    [],
    headerRow,
    ...dataRows
  ];

  const ws = XLSX.utils.aoa_to_sheet(wsData);
  ws['!cols'] = [
    { wch: 10 }, { wch: 25 }, { wch: 22 }, { wch: 12 }, { wch: 10 },
    { wch: 8 }, { wch: 8 }, { wch: 12 }, { wch: 14 }, { wch: 22 }, { wch: 14 }
  ];
  ws['!merges'] = [
    { s: { r: 0, c: 0 }, e: { r: 0, c: 10 } },
    { s: { r: 1, c: 0 }, e: { r: 1, c: 10 } },
    { s: { r: 2, c: 0 }, e: { r: 2, c: 10 } },
    { s: { r: 3, c: 0 }, e: { r: 3, c: 10 } }
  ];

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Inventory');
  XLSX.writeFile(wb, `Inventory_Report_${new Date().toISOString().split('T')[0]}.xlsx`);
  toast(`📊 ${t('excelBtn')}`);
}

// =====================================================
// ✅ INVENTORY REPORT - PDF
// =====================================================
function exportInventoryReportPDF2() {
  if (!DB.inventory.length) {
    toast('❌ គ្មានទិន្នន័យ', 'error');
    return;
  }
  
  const printWindow = window.open('', '_blank');
  if (!printWindow) {
    toast('❌ Browser បិទ Popup', 'error');
    return;
  }
  
  const totalQty = DB.inventory.reduce((s,i) => s + (i.quantity || 0), 0);
  const totalValue = DB.inventory.reduce((s,i) => s + (i.quantity * (i.unit_price || 0)), 0);
  const lowStock = DB.inventory.filter(i => i.quantity <= i.min_stock && i.quantity > 0).length;
  const outStock = DB.inventory.filter(i => i.quantity === 0).length;
  
  const html = `
    <!DOCTYPE html>
    <html lang="km">
    <head>
      <meta charset="UTF-8">
      <title>Inventory Report</title>
      <link href="https://fonts.googleapis.com/css2?family=Moul&family=Siemreap&display=swap" rel="stylesheet">
      <style>
        @page { size: A4 landscape; margin: 8mm; }
        * { box-sizing: border-box; }
        body { font-family: 'Siemreap', sans-serif; margin: 0; padding: 15px; color: #1e293b; font-size: 11px; }
        .header { display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 12px; padding-bottom: 10px; border-bottom: 2px solid #1e40af; min-height: 90px; }
        .header-left { display: flex; flex-direction: column; align-items: center; text-align: center; width: 220px; }
        .logo-box { width: 65px; height: 65px; display: flex; align-items: center; justify-content: center; margin-bottom: 5px; }
        .logo-box img { width: 100%; height: 100%; object-fit: contain; }
        .company-name-kh { font-family: 'Moul', serif; font-size: 11px; color: #1e40af; margin: 0; line-height: 1.5; }
        .company-name-en { font-family: 'Moul', serif; font-size: 9px; color: #1e40af; margin: 3px 0 0; }
        .header-right { text-align: center; font-family: 'Moul', serif; font-size: 12px; line-height: 1.8; color: #1e40af; padding-top: 6px; }
        .title { font-family: 'Moul', serif; font-size: 16px; margin: 12px 0 3px; text-align: center; color: #1e40af; }
        .subtitle { font-family: 'Moul', serif; font-size: 11px; margin: 0 0 15px; text-align: center; color: #1e40af; }
        .stats-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; margin-bottom: 15px; }
        .stat-card { border-radius: 6px; padding: 10px; text-align: center; border: 1px solid; }
        .stat-blue { background: #eff6ff; border-color: #bfdbfe; }
        .stat-purple { background: #faf5ff; border-color: #e9d5ff; }
        .stat-green { background: #f0fdf4; border-color: #bbf7d0; }
        .stat-red { background: #fef2f2; border-color: #fecaca; }
        .stat-value { font-family: 'Moul', serif; font-size: 18px; font-weight: bold; line-height: 1.2; }
        .stat-blue .stat-value { color: #1e40af; }
        .stat-purple .stat-value { color: #7c3aed; }
        .stat-green .stat-value { color: #16a34a; }
        .stat-red .stat-value { color: #dc2626; }
        .stat-label { font-family: 'Siemreap', sans-serif; font-size: 10px; color: #64748b; margin-top: 3px; }
        table { width: 100%; border-collapse: collapse; font-family: 'Siemreap', sans-serif; font-size: 10px; }
        th, td { border: 1px solid #333; padding: 5px 6px; text-align: center; vertical-align: middle; }
        th { background: #1e40af; color: white; font-family: 'Moul', serif; font-size: 9px; }
        td.name { text-align: left; padding-left: 6px; }
        td.money { text-align: right; padding-right: 6px; }
        .footer { margin-top: 25px; display: flex; justify-content: space-around; font-family: 'Siemreap', sans-serif; font-size: 11px; }
        .signature-box { text-align: center; width: 200px; }
        .signature-line { border-top: 1px solid #333; margin-top: 50px; padding-top: 5px; }
        .footer-note { text-align: center; margin-top: 20px; font-family: 'Siemreap', sans-serif; font-size: 9px; color: #94a3b8; }
        .no-print { text-align: center; margin-top: 25px; padding-top: 15px; border-top: 1px dashed #cbd5e1; }
        .btn-print { padding: 12px 30px; font-size: 14px; cursor: pointer; background: #1e40af; color: white; border: none; border-radius: 8px; font-family: 'Siemreap', sans-serif; margin: 0 5px; }
        .btn-close { padding: 12px 30px; font-size: 14px; cursor: pointer; background: #64748b; color: white; border: none; border-radius: 8px; font-family: 'Siemreap', sans-serif; margin: 0 5px; }
        @media print { .no-print { display: none; } body { padding: 0; } }
      </style>
    </head>
    <body>
      <div class="header">
        <div class="header-left">
          <div class="logo-box">
            ${DB.settings.companyLogo ? `<img src="${DB.settings.companyLogo}">` : ''}
          </div>
          <div>
            <div class="company-name-kh">ក្រុមហ៊ុន សុកន ត្រេនស្ព័ត ឯ.ក</div>
            <div class="company-name-en">SOKAN TRANSPORT PTE., LTD.</div>
          </div>
        </div>
        <div class="header-right">
          <div>ព្រះរាជាណាចក្រកម្ពុជា</div>
          <div>ជាតិ សាសនា ព្រះមហាក្សត្រ</div>
        </div>
      </div>
      
      <div class="title">របាយការណ៍ស្តុក</div>
      <div class="subtitle">Inventory Report</div>
      
      <div class="stats-grid">
        <div class="stat-card stat-blue">
          <div class="stat-value">${DB.inventory.length}</div>
          <div class="stat-label">ប្រភេទទំនិញ</div>
        </div>
        <div class="stat-card stat-purple">
          <div class="stat-value">${totalQty}</div>
          <div class="stat-label">ចំនួនសរុប</div>
        </div>
        <div class="stat-card stat-green">
          <div class="stat-value">$${totalValue.toLocaleString()}</div>
          <div class="stat-label">តម្លៃសរុប</div>
        </div>
        <div class="stat-card stat-red">
          <div class="stat-value">${lowStock + outStock}</div>
          <div class="stat-label">ស្តុកតិច/អស់</div>
        </div>
      </div>
      
      <table>
        <thead>
          <tr>
            <th>កូដ</th>
            <th>ឈ្មោះ</th>
            <th>ប្រភេទ</th>
            <th>ឯកតា</th>
            <th>ចំនួន</th>
            <th>Min</th>
            <th>តម្លៃ ($)</th>
            <th>តម្លៃសរុប ($)</th>
            <th>ទីតាំង</th>
            <th>ស្ថានភាព</th>
          </tr>
        </thead>
        <tbody>
          ${DB.inventory.map(i => {
            let status = 'ធម្មតា';
            let statusClass = 'color: #16a34a;';
            if (i.quantity === 0) { status = 'អស់ស្តុក'; statusClass = 'color: #dc2626; font-weight: bold;'; }
            else if (i.quantity <= i.min_stock) { status = 'ស្តុកតិច'; statusClass = 'color: #ca8a04; font-weight: bold;'; }
            
            return `
              <tr>
                <td>${escapeHtml(i.code)}</td>
                <td class="name">${escapeHtml(locName(i))}</td>
                <td>${escapeHtml(getCatalogLabel(INVENTORY_CATEGORIES, i.category))}</td>
                <td>${escapeHtml(getCatalogLabel(INVENTORY_UNITS, i.unit))}</td>
                <td style="${statusClass}">${i.quantity}</td>
                <td>${i.min_stock || 0}</td>
                <td class="money">$${(i.unit_price || 0).toFixed(2)}</td>
                <td class="money">$${(i.quantity * (i.unit_price || 0)).toFixed(2)}</td>
                <td>${escapeHtml(i.location_name || '-')}</td>
                <td style="${statusClass}">${status}</td>
              </tr>
            `;
          }).join('')}
        </tbody>
      </table>
      
      <div class="footer">
        <div class="signature-box">
          <div>ហត្ថលេខាអ្នករៀបចំ</div>
          <div class="signature-line"></div>
        </div>
        <div class="signature-box">
          <div>ហត្ថលេខានាយក</div>
          <div class="signature-line"></div>
        </div>
      </div>
      
      <div class="footer-note">
        បង្កើតនៅ ថ្ងៃទី ${new Date().getDate()} ខែ ${new Date().getMonth()+1} ឆ្នាំ ${new Date().getFullYear()}
      </div>
      
      <div class="no-print">
        <button onclick="window.print()" class="btn-print">🖨️ បោះពុម្ព / Save as PDF</button>
        <button onclick="window.close()" class="btn-close">✖️ បិទ</button>
      </div>
    </body>
    </html>
  `;
  
  printWindow.document.write(html);
  printWindow.document.close();
  toast('🖨️ ចុច Print ដើម្បី Save as PDF');
}

function openInvModal() {
  openInventoryForm(null);
}

function saveInv() {
  const name = document.getElementById('i_name')?.value.trim();
  if (!name) return toast(`❌ ${t('fillRequired')}`, 'error');
  const newId = DB.nextId.inv++;
  DB.inventory.push({
    id: newId,
    code: 'INV' + String(newId).padStart(3, '0'),
    name,
    name_km: name,
    name_en: name,
    quantity: +document.getElementById('i_qty').value || 0,
    min_stock: +document.getElementById('i_min').value || 0,
    unit_price: +document.getElementById('i_price').value || 0,
    category: 'General', unit: 'Piece', location_name: 'Warehouse'
  });
  saveDB(); closeModal(); renderInventory(); toast(`✅ ${t('addedMsg')}`);
}

function editInventory(id) {
  openInventoryForm(id);
}

function deleteInv(id) {
  deleteInventory(id);
}

// =====================================================
// SUPPLIERS
// =====================================================
function renderSuppliers() {
  document.getElementById('pageContent').innerHTML = `
    <div class="card">
      <div class="flex flex-wrap justify-between items-center gap-3 mb-4">
        <h3 class="font-bold">🏭 ${t('suppliers')}</h3>
        <div class="flex gap-2">
          <button onclick="exportSuppliersPDF2()" class="btn btn-secondary">${t('pdfBtn')}</button>
          <button onclick="openSupModal()" class="btn btn-primary">${t('supAdd')}</button>
        </div>
      </div>
      <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
        ${DB.suppliers.map(s => `
          <div class="border rounded-xl p-4 hover:shadow-md transition">
            <div class="flex items-start justify-between gap-2 mb-2">
              <div class="w-12 h-12 bg-gradient-to-br from-orange-400 to-red-500 rounded-lg flex items-center justify-center text-white font-bold flex-shrink-0">${escapeHtml((s.name || 'S').charAt(0))}</div>
              <span class="badge badge-blue text-xs">${escapeHtml(getCatalogLabel(MASTER_CATALOGS.supplierCategory, s.category || 'General'))}</span>
            </div>
            <div class="font-bold">${escapeHtml(locName(s))}</div>
            <div class="text-xs text-slate-500 font-mono">${escapeHtml(s.code || '-')}</div>
            <div class="mt-2 text-xs space-y-1 text-slate-600">
              ${s.contact_person ? `<div>👤 ${escapeHtml(s.contact_person)}</div>` : ''}
              <div>📞 ${escapeHtml(s.phone || '-')}</div>
              <div>📧 ${escapeHtml(s.email || '-')}</div>
              ${s.payment_terms ? `<div>💳 ${escapeHtml(getCatalogLabel(MASTER_CATALOGS.paymentTerms, s.payment_terms))}</div>` : ''}
              ${s.tax_id ? `<div>🧾 ${escapeHtml(s.tax_id)}</div>` : ''}
              ${s.address ? `<div class="truncate" title="${escapeHtml(s.address)}">📍 ${escapeHtml(s.address)}</div>` : ''}
            </div>
            <div class="flex gap-3 mt-3 pt-2 border-t text-xs">
              <button onclick="openSupModal(${s.id})" class="text-blue-600 hover:underline">✏️ ${t('edit')}</button>
              <button onclick="deleteSupplier(${s.id})" class="text-red-600 hover:underline">🗑️ ${t('delete')}</button>
            </div>
          </div>
        `).join('') || `<p class="col-span-full text-center text-slate-400 py-8">${t('empNoData')}</p>`}
      </div>
    </div>
  `;
}
// =====================================================
// ✅ SUPPLIERS REPORT - PDF (HTML Print with Khmer Fonts)
// =====================================================
function exportSuppliersPDF2() {
  if (!DB.suppliers.length) {
    toast('❌ ' + t('empNoData'), 'error');
    return;
  }
  
  const printWindow = window.open('', '_blank');
  if (!printWindow) {
    toast(currentLang === 'km' ? '❌ Browser បិទ Popup' : '❌ Popup blocked by browser', 'error');
    return;
  }
  
  const html = `
    <!DOCTYPE html>
    <html lang="${currentLang}">
    <head>
      <meta charset="UTF-8">
      <title>${escapeHtml(t('suppliers'))}</title>
      <!-- ✅ ភ្ជាប់ Font ខ្មែរពី Google Fonts -->
      <link href="https://fonts.googleapis.com/css2?family=Moul&family=Siemreap&display=swap" rel="stylesheet">
      <style>
        @page { size: A4 portrait; margin: 10mm; }
        * { box-sizing: border-box; }
        body {
          font-family: 'Siemreap', sans-serif;
          margin: 0; padding: 15px;
          color: #1e293b; font-size: 11px;
        }
        .header {
          display: flex; justify-content: space-between;
          align-items: flex-start; margin-bottom: 12px;
          padding-bottom: 10px; border-bottom: 2px solid #1e40af;
          min-height: 90px;
        }
        .header-left {
          display: flex; flex-direction: column;
          align-items: center; text-align: center; width: 220px;
        }
        .logo-box {
          width: 65px; height: 65px;
          display: flex; align-items: center; justify-content: center;
          margin-bottom: 5px;
        }
        .logo-box img { width: 100%; height: 100%; object-fit: contain; }
        .company-info { text-align: center; width: 100%; }
        .company-name-kh {
          font-family: 'Moul', serif;
          font-size: 11px;
          color: #1e40af; margin: 0; line-height: 1.5; white-space: nowrap;
        }
        .company-name-en {
          font-family: 'Moul', serif;
          font-size: 9px;
          color: #1e40af; margin: 3px 0 0; white-space: nowrap;
        }
        .header-right {
          text-align: center; font-family: 'Moul', serif;
          font-size: 12px; line-height: 1.8;
          color: #1e40af; padding-top: 6px;
        }
        .title {
          font-family: 'Moul', serif;
          font-size: 16px;
          margin: 12px 0 3px; text-align: center; color: #1e40af;
        }
        .subtitle {
          font-family: 'Moul', serif;
          font-size: 11px;
          margin: 0 0 15px; text-align: center; color: #1e40af;
        }
        table {
          width: 100%; border-collapse: collapse;
          font-family: 'Siemreap', sans-serif;
          font-size: 10px;
        }
        th, td {
          border: 1px solid #333; padding: 5px 8px;
          text-align: center; vertical-align: middle;
        }
        th {
          background: #1e40af; color: white;
          font-family: 'Moul', serif;
          font-size: 9px; line-height: 1.4;
        }
        td.name { text-align: left; padding-left: 8px; }
        .footer {
          margin-top: 25px;
          display: flex; justify-content: space-around;
          font-family: 'Siemreap', sans-serif; font-size: 11px;
        }
        .signature-box { text-align: center; width: 200px; }
        .signature-line {
          border-top: 1px solid #333;
          margin-top: 50px; padding-top: 5px;
        }
        .footer-note {
          text-align: center; margin-top: 20px;
          font-family: 'Siemreap', sans-serif; font-size: 9px; color: #94a3b8;
        }
        .no-print {
          text-align: center; margin-top: 25px;
          padding-top: 15px; border-top: 1px dashed #cbd5e1;
        }
        .btn-print {
          padding: 12px 30px; font-size: 14px; cursor: pointer;
          background: #1e40af; color: white; border: none;
          border-radius: 8px; font-family: 'Siemreap', sans-serif;
          margin: 0 5px;
        }
        .btn-close {
          padding: 12px 30px; font-size: 14px; cursor: pointer;
          background: #64748b; color: white; border: none;
          border-radius: 8px; font-family: 'Siemreap', sans-serif;
          margin: 0 5px;
        }
        @media print { .no-print { display: none; } body { padding: 0; } }
      </style>
    </head>
    <body>
      <div class="header">
        <div class="header-left">
          <div class="logo-box">
            ${DB.settings.companyLogo ? `<img src="${DB.settings.companyLogo}">` : ''}
          </div>
          <div class="company-info">
            <div class="company-name-kh">${escapeHtml(DB.settings.companyName || 'ក្រុមហ៊ុន សុកន ត្រេនស្ព័ត ឯ.ក')}</div>
            <div class="company-name-en">${escapeHtml(DB.settings.companyNameEn || 'SOKAN TRANSPORT PTE., LTD.')}</div>
          </div>
        </div>
        <div class="header-right">
          <div>ព្រះរាជាណាចក្រកម្ពុជា</div>
          <div>ជាតិ សាសនា ព្រះមហាក្សត្រ</div>
        </div>
      </div>
      
      <div class="title">${currentLang === 'km' ? 'របាយការណ៍អ្នកផ្គត់ផ្គង់' : 'Suppliers Directory Report'}</div>
      <div class="subtitle">${currentLang === 'km' ? `Suppliers Report - សរុប ${DB.suppliers.length} ក្រុមហ៊ុន` : `Total: ${DB.suppliers.length} Suppliers`}</div>
      
      <table>
        <thead>
          <tr>
            <th style="width: 45px;">${currentLang === 'km' ? 'ល.រ' : '#'}</th>
            <th style="width: 80px;">${escapeHtml(t('code'))}</th>
            <th>${escapeHtml(t('supCompanyName'))}</th>
            <th style="width: 110px;">${escapeHtml(t('supCategory'))}</th>
            <th style="width: 100px;">${escapeHtml(t('phone'))}</th>
            <th style="width: 130px;">${escapeHtml(t('email'))}</th>
            <th style="width: 80px;">${escapeHtml(t('status'))}</th>
          </tr>
        </thead>
        <tbody>
          ${DB.suppliers.map((s, idx) => `
            <tr>
              <td>${String(idx + 1).padStart(2, '0')}</td>
              <td>${escapeHtml(s.code || '')}</td>
              <td class="name">${escapeHtml(locName(s))}</td>
              <td>${escapeHtml(getCatalogLabel(MASTER_CATALOGS.supplierCategory, s.category || 'General'))}</td>
              <td>${escapeHtml(s.phone || '-')}</td>
              <td>${escapeHtml(s.email || '-')}</td>
              <td>${escapeHtml(s.status === 'inactive' ? t('stInactive') : t('stActive'))}</td>
            </tr>
          `).join('')}
        </tbody>
      </table>
      
      <div class="footer">
        <div class="signature-box">
          <div>${currentLang === 'km' ? 'ហត្ថលេខាអ្នករៀបចំ' : 'Prepared By'}</div>
          <div class="signature-line"></div>
        </div>
        <div class="signature-box">
          <div>${currentLang === 'km' ? 'ហត្ថលេខានាយក' : 'Approved By'}</div>
          <div class="signature-line"></div>
        </div>
      </div>
      
      <div class="footer-note">
        ${currentLang === 'km' ? `បង្កើតនៅ ថ្ងៃទី ${new Date().getDate()} ខែ ${new Date().getMonth()+1} ឆ្នាំ ${new Date().getFullYear()}` : `Generated on ${formatCurrentDateText()}`}
      </div>
      
      <div class="no-print">
        <button onclick="window.print()" class="btn-print">🖨️ ${t('print')} / PDF</button>
        <button onclick="window.close()" class="btn-close">✖️ ${t('close')}</button>
      </div>
    </body>
    </html>
  `;
  
  printWindow.document.write(html);
  printWindow.document.close();
  toast(currentLang === 'km' ? '🖨️ ចុច Print ដើម្បី Save as PDF' : '🖨️ Click Print to Save as PDF');
}

function openSupModal(id = null) {
  const s = id ? DB.suppliers.find(x => x.id === id) : null;
  document.getElementById('modalContainer').classList.add('modal-md');
  document.getElementById('modalTitle').textContent = s ? `✏️ ${t('edit')} - ${locName(s)}` : `🏭 ${t('supAdd')}`;
  document.getElementById('modalBody').innerHTML = `
    <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
      <div class="md:col-span-2"><label class="text-sm font-medium">${t('supCompanyName')} <span class="text-red-500">*</span></label><input id="s_name" class="input" value="${escapeHtml(s?.name || '')}"></div>
      <div><label class="text-sm font-medium">${t('supCategory')}</label><select id="s_category" class="input">${renderCatalogOptions(MASTER_CATALOGS.supplierCategory, s?.category || 'General')}</select></div>
      <div><label class="text-sm font-medium">${t('supPaymentTerms')}</label><select id="s_payment_terms" class="input">${renderCatalogOptions(MASTER_CATALOGS.paymentTerms, s?.payment_terms || 'net30')}</select></div>
      <div><label class="text-sm font-medium">${t('supContactPerson')}</label><input id="s_contact" class="input" value="${escapeHtml(s?.contact_person || '')}"></div>
      <div><label class="text-sm font-medium">${t('phone')}</label><input id="s_phone" class="input" value="${escapeHtml(s?.phone || '')}"></div>
      <div><label class="text-sm font-medium">${t('email')}</label><input id="s_email" type="email" class="input" value="${escapeHtml(s?.email || '')}"></div>
      <div><label class="text-sm font-medium">${t('supTaxId')}</label><input id="s_tax_id" class="input" value="${escapeHtml(s?.tax_id || '')}"></div>
      <div class="md:col-span-2"><label class="text-sm font-medium">${t('address')}</label><input id="s_address" class="input" value="${escapeHtml(s?.address || '')}"></div>
    </div>
    <div class="flex justify-end gap-2 mt-6 pt-4 border-t">
      <button onclick="closeModal()" class="btn btn-secondary">${t('cancel')}</button>
      <button onclick="saveSup(${s ? s.id : 'null'})" class="btn btn-primary">${t('save')}</button>
    </div>
  `;
  openModal();
}

function saveSup(editId = null) {
  const name = document.getElementById('s_name').value.trim();
  if (!name) return toast('❌ ' + t('fillRequired'), 'error');
  const payload = {
    name,
    category: document.getElementById('s_category').value,
    payment_terms: document.getElementById('s_payment_terms').value,
    contact_person: document.getElementById('s_contact').value.trim(),
    phone: document.getElementById('s_phone').value.trim(),
    email: document.getElementById('s_email').value.trim(),
    tax_id: document.getElementById('s_tax_id').value.trim(),
    address: document.getElementById('s_address').value.trim()
  };
  if (editId) {
    const existing = DB.suppliers.find(x => x.id === editId);
    if (!existing) return;
    Object.assign(existing, payload);
    saveDB(); closeModal(); renderSuppliers(); toast('✅ ' + t('updatedMsg'));
  } else {
    DB.suppliers.push({
      id: DB.nextId.sup++,
      code: 'SUP' + String(DB.nextId.sup).padStart(3, '0'),
      ...payload,
      status: 'active'
    });
    saveDB(); closeModal(); renderSuppliers(); toast('✅ ' + t('addedMsg'));
  }
}

function deleteSupplier(id) {
  if (!confirm(t('deleteConfirm'))) return;
  DB.suppliers = DB.suppliers.filter(s => s.id !== id);
  saveDB(); renderSuppliers(); toast('🗑️ ' + t('deletedMsg'));
}

// =====================================================
// PURCHASE ORDERS
// =====================================================
function renderPurchase() {
  document.getElementById('pageContent').innerHTML = `
    <div class="card">
      <div class="flex flex-wrap justify-between items-center gap-3 mb-4">
        <h3 class="font-bold">🛒 ${t('purchase')}</h3>
        <button onclick="openPOModal()" class="btn btn-primary">${t('poAdd')}</button>
      </div>
      <div class="overflow-x-auto">
      <table class="w-full text-sm">
        <thead class="bg-slate-50"><tr>
          <th class="text-left p-3">${t('poCode')}</th>
          <th class="text-left p-3">${t('poSupplier')}</th>
          <th class="text-center p-3">${t('poItems')}</th>
          <th class="text-left p-3">${t('poPaymentTerms')}</th>
          <th class="text-center p-3">${t('poExpectedDate')}</th>
          <th class="text-right p-3">${t('poTotal')}</th>
          <th class="text-center p-3">${t('status')}</th>
          <th class="text-right p-3">${t('actions')}</th>
        </tr></thead>
        <tbody>
          ${DB.purchaseOrders.map(p => `
            <tr class="border-b table-row">
              <td class="p-3 font-mono text-xs">${escapeHtml(p.code)}</td>
              <td class="p-3">${escapeHtml(getSupName(p.supplier_id))}</td>
              <td class="p-3 text-center">${Number(p.items || 0)}</td>
              <td class="p-3 text-xs">${escapeHtml(p.payment_terms ? getCatalogLabel(MASTER_CATALOGS.paymentTerms, p.payment_terms) : '-')}</td>
              <td class="p-3 text-center text-xs">${escapeHtml(p.expected_date || '-')}</td>
              <td class="p-3 text-right font-medium">$${Number(p.total || 0).toFixed(2)}</td>
              <td class="p-3 text-center">
                <select onchange="updatePOStatus(${p.id}, this.value)" class="input" style="padding:4px 8px;font-size:12px;width:auto;">
                  ${renderCatalogOptions(MASTER_CATALOGS.poStatus, p.status || 'pending')}
                </select>
              </td>
              <td class="p-3 text-right whitespace-nowrap">
                <button onclick="openPOModal(${p.id})" class="text-blue-600 hover:bg-blue-50 px-2 py-1 rounded text-xs" title="${t('edit')}">✏️</button>
                <button onclick="deletePO(${p.id})" class="text-red-600 hover:bg-red-50 px-2 py-1 rounded text-xs" title="${t('delete')}">🗑️</button>
              </td>
            </tr>
          `).join('') || `<tr><td colspan="8" class="text-center p-8 text-slate-400">${t('empNoData')}</td></tr>`}
        </tbody>
      </table>
      </div>
    </div>
  `;
}
function updatePOStatus(id, status) {
  const p = DB.purchaseOrders.find(x => x.id === id);
  if (!p) return;
  const prevStatus = p.status;
  p.status = status;
  if (status === 'received' && prevStatus !== 'received' && p.inventory_item_id && !p.stock_credited) {
    const inv = DB.inventory.find(x => x.id === +p.inventory_item_id);
    const addQty = Number(p.receive_qty || p.items || 0);
    if (inv && addQty > 0) {
      const before = Number(inv.quantity) || 0;
      const after = before + addQty;
      inv.quantity = after;
      inv.status = after === 0 ? 'out' : (after <= inv.min_stock ? 'low' : 'normal');
      DB.inventoryMovements.push({
        id: DB.nextId.invMovement++,
        item_id: inv.id,
        code: inv.code,
        name: locName(inv),
        type: 'in',
        reference: p.code,
        quantity: addQty,
        before_qty: before,
        after_qty: after,
        note: `Auto stock-in from ${p.code}`,
        user_id: currentUser?.id || 1,
        created_at: new Date().toISOString()
      });
      p.stock_credited = true;
      toast(`📦 +${addQty} ${locName(inv)} ${currentLang === 'km' ? 'បានបញ្ចូលក្នុងស្តុក!' : 'added to inventory!'}`);
    }
  }
  logAudit(currentUser?.id, 'UPDATE_PO_STATUS', 'purchase', id, `${p.code} -> ${status}`);
  saveDB();
  if (document.querySelector('.sidebar-link.active')?.getAttribute('data-page') === 'purchase') renderPurchase();
  toast('✅ ' + t('updatedMsg'));
}

function deletePO(id) {
  if (!confirm(t('deleteConfirm'))) return;
  DB.purchaseOrders = DB.purchaseOrders.filter(p => p.id !== id);
  saveDB(); renderPurchase(); toast('🗑️ ' + t('deletedMsg'));
}

function openPOModal(id = null) {
  const p = id ? DB.purchaseOrders.find(x => x.id === id) : null;
  document.getElementById('modalContainer').classList.add('modal-md');
  document.getElementById('modalTitle').textContent = p ? `✏️ ${t('edit')} - ${p.code}` : `🛒 ${t('poAdd')}`;
  document.getElementById('modalBody').innerHTML = `
    <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
      <div class="md:col-span-2"><label class="text-sm font-medium">${t('poSupplier')}</label>
        <select id="po_sup" class="input">${DB.suppliers.map(s => `<option value="${s.id}" ${p?.supplier_id === s.id ? 'selected' : ''}>${escapeHtml(locName(s))}</option>`).join('') || `<option value="">${t('none')}</option>`}</select>
      </div>
      <div><label class="text-sm font-medium">${t('poItems')}</label><input id="po_items" type="number" min="1" class="input" value="${p?.items ?? 1}"></div>
      <div><label class="text-sm font-medium">${t('poTotal')}</label><input id="po_total" type="number" min="0" step="0.01" class="input" value="${p?.total ?? 0}"></div>
      <div><label class="text-sm font-medium">${t('poPaymentTerms')}</label><select id="po_payment_terms" class="input">${renderCatalogOptions(MASTER_CATALOGS.paymentTerms, p?.payment_terms || 'net30')}</select></div>
      <div><label class="text-sm font-medium">${t('poExpectedDate')}</label><input id="po_expected_date" type="date" class="input" value="${escapeHtml(p?.expected_date || '')}"></div>
      <div><label class="text-sm font-medium">${t('status')}</label><select id="po_status" class="input">${renderCatalogOptions(MASTER_CATALOGS.poStatus, p?.status || 'pending')}</select></div>
      <div><label class="text-sm font-medium">${currentLang === 'km' ? 'ភ្ជាប់ទំនិញក្នុងស្តុក (ស្រេចចិត្ត)' : 'Link Inventory Item (Optional)'}</label>
        <select id="po_inv_item" class="input">
          <option value="">${t('none')}</option>
          ${(DB.inventory || []).map(i => `<option value="${i.id}" ${p?.inventory_item_id === i.id ? 'selected' : ''}>${escapeHtml(i.code)} - ${escapeHtml(locName(i))} (${i.quantity})</option>`).join('')}
        </select>
      </div>
      <div><label class="text-sm font-medium">${currentLang === 'km' ? 'ចំនួនបញ្ចូលស្តុកពេលទទួល' : 'Stock-In Qty on Receive'}</label><input id="po_receive_qty" type="number" min="0" class="input" value="${p?.receive_qty ?? ''}" placeholder="0"></div>
      <div><label class="text-sm font-medium">${t('notes')}</label><input id="po_notes" class="input" value="${escapeHtml(p?.notes || '')}"></div>
    </div>
    <div class="flex justify-end gap-2 mt-6 pt-4 border-t">
      <button onclick="closeModal()" class="btn btn-secondary">${t('cancel')}</button>
      <button onclick="savePO(${p ? p.id : 'null'})" class="btn btn-primary">${t('save')}</button>
    </div>
  `;
  openModal();
}

function savePO(editId = null) {
  const payload = {
    supplier_id: +document.getElementById('po_sup').value,
    items: +document.getElementById('po_items').value || 0,
    total: +document.getElementById('po_total').value || 0,
    payment_terms: document.getElementById('po_payment_terms').value,
    expected_date: document.getElementById('po_expected_date').value,
    status: document.getElementById('po_status').value || 'pending',
    inventory_item_id: +document.getElementById('po_inv_item')?.value || null,
    receive_qty: +document.getElementById('po_receive_qty')?.value || 0,
    notes: document.getElementById('po_notes').value.trim()
  };
  if (editId) {
    const existing = DB.purchaseOrders.find(x => x.id === editId);
    if (!existing) return;
    Object.assign(existing, payload);
    saveDB(); closeModal(); renderPurchase(); toast('✅ ' + t('updatedMsg'));
  } else {
    DB.purchaseOrders.push({
      id: DB.nextId.po++,
      code: 'PO-' + new Date().getFullYear() + '-' + String(DB.nextId.po).padStart(3, '0'),
      ...payload,
      created_at: new Date().toISOString()
    });
    saveDB(); closeModal(); renderPurchase(); toast('✅ ' + t('addedMsg'));
  }
}
// =====================================================
// ✅ REPORTS PAGE (13 Reports)
// =====================================================
let repPeriodType = 'monthly';
let repDateValue = new Date().toISOString().split('T')[0];
let repMonthValue = new Date().toISOString().slice(0, 7);
let repYearValue = String(new Date().getFullYear());
let repGroupFilter = 'all';
let repNssfFilter = '';
let repTaxFilter = '';

function getReportPeriodRange() {
  const pad = n => String(n).padStart(2, '0');
  const fmt = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  if (repPeriodType === 'daily') {
    const d = repDateValue || fmt(new Date());
    return { type: 'daily', start: d, end: d, labelKm: `ប្រចាំថ្ងៃទី ${d}`, labelEn: `Daily (${d})`, fileTag: `Daily_${d}` };
  }
  if (repPeriodType === 'weekly') {
    const base = new Date((repDateValue || fmt(new Date())) + 'T00:00:00');
    const day = base.getDay();
    const diffToMon = (day === 0 ? -6 : 1 - day);
    const mon = new Date(base); mon.setDate(base.getDate() + diffToMon);
    const sun = new Date(mon); sun.setDate(mon.getDate() + 6);
    const s = fmt(mon), e = fmt(sun);
    return { type: 'weekly', start: s, end: e, labelKm: `ប្រចាំសប្ដាហ៍ (${s} ដល់ ${e})`, labelEn: `Weekly (${s} to ${e})`, fileTag: `Weekly_${s}_to_${e}` };
  }
  if (repPeriodType === 'yearly') {
    const y = repYearValue || String(new Date().getFullYear());
    return { type: 'yearly', start: `${y}-01-01`, end: `${y}-12-31`, labelKm: `ប្រចាំឆ្នាំ ${y}`, labelEn: `Yearly (${y})`, fileTag: `Yearly_${y}` };
  }
  const ym = repMonthValue || new Date().toISOString().slice(0, 7);
  const [yr, mo] = ym.split('-').map(Number);
  const lastDay = new Date(yr, mo, 0).getDate();
  const s = `${yr}-${pad(mo)}-01`, e = `${yr}-${pad(mo)}-${pad(lastDay)}`;
  return { type: 'monthly', start: s, end: e, labelKm: `ប្រចាំខែ ${pad(mo)}/${yr}`, labelEn: `Monthly (${pad(mo)}/${yr})`, fileTag: `Monthly_${yr}_${pad(mo)}` };
}

function inReportPeriod(dateStr, mode = 'period') {
  const range = getReportPeriodRange();
  if (!dateStr) return mode === 'asof';
  const iso = String(dateStr).slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return mode === 'asof';
  return mode === 'asof' ? iso <= range.end : (iso >= range.start && iso <= range.end);
}

function setReportPeriodType(type) {
  repPeriodType = type;
  renderReports();
}

function getFilteredReportEmployees() {
  return DB.employees.filter(e => {
    if (!inReportPeriod(e.hire_date || e.created_at, 'asof')) return false;
    if (repNssfFilter === 'has' && !hasEmpNssf(e)) return false;
    if (repNssfFilter === 'none' && hasEmpNssf(e)) return false;
    if (repTaxFilter === 'has' && !hasEmpTax(e)) return false;
    if (repTaxFilter === 'none' && hasEmpTax(e)) return false;
    return true;
  });
}

function renderReports() {
  const range = getReportPeriodRange();
  const allReports = [
    { id: 'empMaster', group: 'hr', icon: '👥', name: 'បញ្ជីបុគ្គលិកសរុប', nameEn: 'Employee Master List', color: '#2563eb' },
    { id: 'nssfTax', group: 'hr', icon: '🧾', name: 'បុគ្គលិក ប.ស.ស & ប្រកាសពន្ធ', nameEn: 'NSSF & Tax Declaration', color: '#0891b2' },
    { id: 'orgStructure', group: 'hr', icon: '🏢', name: 'រចនាសម្ព័ន្ធ សាខា ផ្នែក និងតំណែង', nameEn: 'Organization & Positions', color: '#7c3aed' },
    { id: 'attendanceRep', group: 'ops', icon: '⏰', name: 'វត្តមានបុគ្គលិក', nameEn: 'Attendance Report', color: '#059669' },
    { id: 'leaveRep', group: 'ops', icon: '🗓️', name: 'ការសុំច្បាប់ឈប់សម្រាក', nameEn: 'Leave Requests Report', color: '#d97706' },
    { id: 'payrollRep', group: 'ops', icon: '💵', name: 'បើកប្រាក់បៀវត្សរ៍ និងពន្ធ', nameEn: 'Payroll & Tax Summary', color: '#16a34a' },
    { id: 'deductionsRep', group: 'ops', icon: '💸', name: 'កាត់លុយបុគ្គលិក (បាត់/ខូចសម្ភារៈ)', nameEn: 'Salary Deductions (Lost/Damaged)', color: '#dc2626' },
    { id: 'contractsRep', group: 'hr', icon: '📝', name: 'កិច្ចសន្យាការងារ & កិច្ចព្រមព្រៀង', nameEn: 'Contracts Report', color: '#4f46e5' },
    { id: 'documentsRep', group: 'hr', icon: '📎', name: 'បណ្ណាល័យឯកសារ', nameEn: 'Documents Report', color: '#64748b' },
    { id: 'vehiclesRep', group: 'asset', icon: '🚚', name: 'រថយន្តដឹកជញ្ជូន & ជួសជុល', nameEn: 'Fleet & Vehicles Report', color: '#ea580c' },
    { id: 'assetRegister', group: 'asset', icon: '💼', name: 'បញ្ជីសម្ភារៈសរុប', nameEn: 'Asset Register', color: '#8b5cf6' },
    { id: 'assetByEmployee', group: 'asset', icon: '👤', name: 'សម្ភារៈតាមបុគ្គលិក', nameEn: 'Asset by Employee', color: '#ec4899' },
    { id: 'assetByDepartment', group: 'asset', icon: '🏛️', name: 'សម្ភារៈតាមផ្នែក', nameEn: 'Asset by Department', color: '#10b981' },
    { id: 'assetByLocation', group: 'asset', icon: '📍', name: 'សម្ភារៈតាមទីតាំង', nameEn: 'Asset by Location', color: '#f59e0b' },
    { id: 'issueReturn', group: 'asset', icon: '📤', name: 'ប្រគល់ និងប្រគល់ត្រឡប់សម្ភារៈ', nameEn: 'Asset Issue & Return', color: '#6366f1' },
    { id: 'lostDamaged', group: 'asset', icon: '⚠️', name: 'សម្ភារៈបាត់ / ខូចខាត', nameEn: 'Lost & Damaged Assets', color: '#ef4444' },
    { id: 'repairCost', group: 'asset', icon: '🔧', name: 'ថ្លៃជួសជុលសម្ភារៈ', nameEn: 'Asset Repair Cost', color: '#f97316' },
    { id: 'warrantyExpiry', group: 'asset', icon: '🛡️', name: 'ការធានាសម្ភារៈផុតកំណត់', nameEn: 'Warranty Expiry', color: '#14b8a6' },
    { id: 'disposal', group: 'asset', icon: '🗑️', name: 'បោះបង់សម្ភារៈ', nameEn: 'Asset Disposal', color: '#475569' },
    { id: 'stockBalance', group: 'inv', icon: '📦', name: 'សមតុល្យស្តុកទំនិញ', nameEn: 'Stock Balance', color: '#3b82f6' },
    { id: 'stockMovement', group: 'inv', icon: '📊', name: 'ចលនាចេញ-ចូលស្តុក', nameEn: 'Stock Movement', color: '#06b6d4' },
    { id: 'stockCount', group: 'inv', icon: '🔢', name: 'រាប់ផ្ទៀងផ្ទាត់ស្តុក', nameEn: 'Physical Stock Count', color: '#84cc16' },
    { id: 'monthlyInventory', group: 'inv', icon: '📅', name: 'វាយតម្លៃស្តុកតាមគ្រា', nameEn: 'Period Inventory Valuation', color: '#0891b2' },
    { id: 'suppliersRep', group: 'inv', icon: '🤝', name: 'បញ្ជីអ្នកផ្គត់ផ្គង់', nameEn: 'Suppliers Directory', color: '#0d9488' },
    { id: 'purchaseOrdersRep', group: 'inv', icon: '🛒', name: 'ការបញ្ជាទិញ (Purchase Orders)', nameEn: 'Purchase Orders Report', color: '#7c2d12' },
    { id: 'budgetVsActual', group: 'fin', icon: '💳', name: 'ផែនការថវិកា vs ចំណាយជាក់ស្ដែង', nameEn: 'Budget vs Actual Spend Report', color: '#0f766e' },
    { id: 'autoAlertsRep', group: 'sys', icon: '🔔', name: 'ការជូនដំណឹង និងហានិភ័យបច្ចុប្បន្ន', nameEn: 'Active Alerts & Risk Audit', color: '#dc2626' },
    { id: 'auditLogsRep', group: 'sys', icon: '🔍', name: 'ប្រវត្តិសកម្មភាពប្រព័ន្ធ (Audit)', nameEn: 'Audit Trail Report', color: '#334155' }
  ];

  const visibleReports = repGroupFilter === 'all' ? allReports : allReports.filter(r => r.group === repGroupFilter);

  document.getElementById('pageContent').innerHTML = `
    <div class="card space-y-5">
      <div class="flex flex-wrap justify-between items-start gap-3 pb-4 border-b">
        <div>
          <h3 class="font-bold text-lg">📈 មជ្ឈមណ្ឌលរបាយការណ៍គ្រប់ផ្នែក (Enterprise Reports Center)</h3>
          <p class="text-xs text-slate-500 mt-1">ទាញយកទិន្នន័យគ្រប់ផ្នែកតាម ប្រចាំថ្ងៃ សប្ដាហ៍ ខែ និងឆ្នាំ (Excel / PDF)</p>
        </div>
        <button onclick="exportAllReportsWorkbook()" class="btn btn-primary">📦 ទាញយក Excel សរុបគ្រប់ផ្នែក (All-in-One)</button>
      </div>

      <div class="p-4 bg-slate-50 border rounded-xl flex flex-wrap items-center justify-between gap-3">
        <div class="flex flex-wrap gap-2">
          <button onclick="setReportPeriodType('daily')" class="btn btn-sm ${repPeriodType==='daily'?'btn-primary':'btn-secondary'}">ប្រចាំថ្ងៃ</button>
          <button onclick="setReportPeriodType('weekly')" class="btn btn-sm ${repPeriodType==='weekly'?'btn-primary':'btn-secondary'}">ប្រចាំសប្ដាហ៍</button>
          <button onclick="setReportPeriodType('monthly')" class="btn btn-sm ${repPeriodType==='monthly'?'btn-primary':'btn-secondary'}">ប្រចាំខែ</button>
          <button onclick="setReportPeriodType('yearly')" class="btn btn-sm ${repPeriodType==='yearly'?'btn-primary':'btn-secondary'}">ប្រចាំឆ្នាំ</button>
        </div>
        <div class="flex flex-wrap items-center gap-2">
          ${repPeriodType === 'daily' || repPeriodType === 'weekly'
            ? `<input type="date" class="input" style="width:165px;" value="${repDateValue}" onchange="repDateValue=this.value;renderReports()">`
            : repPeriodType === 'monthly'
            ? `<input type="month" class="input" style="width:165px;" value="${repMonthValue}" onchange="repMonthValue=this.value;renderReports()">`
            : `<input type="number" class="input" style="width:120px;" min="2020" max="2099" value="${repYearValue}" onchange="repYearValue=this.value;renderReports()">`}
          <select class="input" style="width:155px;" onchange="repNssfFilter=this.value;renderReports()">
            <option value="" ${repNssfFilter===''?'selected':''}>ប.ស.ស (ទាំងអស់)</option>
            <option value="has" ${repNssfFilter==='has'?'selected':''}>មាន ប.ស.ស</option>
            <option value="none" ${repNssfFilter==='none'?'selected':''}>គ្មាន ប.ស.ស</option>
          </select>
          <select class="input" style="width:175px;" onchange="repTaxFilter=this.value;renderReports()">
            <option value="" ${repTaxFilter===''?'selected':''}>ប្រកាសពន្ធ (ទាំងអស់)</option>
            <option value="has" ${repTaxFilter==='has'?'selected':''}>មានឈ្មោះប្រកាសពន្ធ</option>
            <option value="none" ${repTaxFilter==='none'?'selected':''}>មិនទាន់ប្រកាសពន្ធ</option>
          </select>
          <span class="text-xs font-medium text-blue-700 bg-blue-50 border border-blue-200 px-3 py-1.5 rounded-lg">📅 ${escapeHtml(range.labelKm)}</span>
        </div>
      </div>

      <div class="flex flex-wrap gap-2">
        ${[
          ['all', `ទាំងអស់ (${allReports.length})`],
          ['hr', 'ធនធានមនុស្ស & ច្បាប់'],
          ['ops', 'វត្តមាន ច្បាប់ & ប្រាក់ខែ'],
          ['fin', 'ថវិកា និងចំណាយ'],
          ['asset', 'សម្ភារៈ & រថយន្ត'],
          ['inv', 'ស្តុក អ្នកផ្គត់ផ្គង់ & PO'],
          ['sys', 'ជូនដំណឹង & សវនកម្ម']
        ].map(([k, lbl]) => `<button onclick="repGroupFilter='${k}';renderReports()" class="btn btn-sm ${repGroupFilter===k?'btn-primary':'btn-secondary'}">${lbl}</button>`).join('')}
      </div>

      <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        ${visibleReports.map(r => `
          <div class="border rounded-xl p-4 hover:shadow-md transition bg-white" style="border-color: ${r.color}35;">
            <div class="flex items-start gap-3">
              <div class="w-11 h-11 rounded-lg flex items-center justify-center text-xl flex-shrink-0" style="background: ${r.color}18;">${r.icon}</div>
              <div class="flex-1 min-w-0">
                <h4 class="font-bold text-sm text-slate-800">${r.name}</h4>
                <p class="text-xs text-slate-500 mt-0.5">${r.nameEn}</p>
                <div class="text-[11px] text-slate-400 mt-1">${escapeHtml(range.labelKm)}</div>
              </div>
            </div>
            <div class="flex gap-2 mt-3 pt-3 border-t">
              <button onclick="previewReport('${r.id}')" class="btn btn-primary btn-sm">👁️ ${currentLang === 'km' ? 'មើល' : 'Preview'}</button>
              <button onclick="runReport('${r.id}', 'excel')" class="flex-1 btn btn-secondary btn-sm">📊 Excel</button>
              <button onclick="runReport('${r.id}', 'pdf')" class="flex-1 btn btn-secondary btn-sm">📕 PDF</button>
            </div>
          </div>
        `).join('')}
      </div>
    </div>
  `;
}

function runReport(reportId, format = 'pdf') {
  const range = getReportPeriodRange();
  const existingMap = {
    stockBalance: { excel: exportStockBalanceExcel, pdf: exportStockBalancePDF },
    assetRegister: { excel: exportAssetRegisterExcel, pdf: exportAssetRegisterPDF },
    assetByEmployee: { excel: exportAssetByEmployeeExcel, pdf: exportAssetByEmployeePDF },
    assetByDepartment: { excel: exportAssetByDepartmentExcel, pdf: exportAssetByDepartmentPDF },
    assetByLocation: { excel: exportAssetByLocationExcel, pdf: exportAssetByLocationPDF },
    stockMovement: { excel: exportStockMovementExcel, pdf: exportStockMovementPDF },
    issueReturn: { excel: exportIssueReturnExcel, pdf: exportIssueReturnPDF },
    lostDamaged: { excel: exportLostDamagedExcel, pdf: exportLostDamagedPDF },
    repairCost: { excel: exportRepairCostExcel, pdf: exportRepairCostPDF },
    warrantyExpiry: { excel: exportWarrantyExpiryExcel, pdf: exportWarrantyExpiryPDF },
    stockCount: { excel: exportStockCountExcel, pdf: exportStockCountPDF },
    disposal: { excel: exportDisposalExcel, pdf: exportDisposalPDF },
    monthlyInventory: { excel: exportMonthlyInventoryExcel, pdf: exportMonthlyInventoryPDF }
  };

  if (existingMap[reportId]) {
    return existingMap[reportId][format]();
  }

  const builders = {
    empMaster: () => {
      const rows = getFilteredReportEmployees();
      return {
        titleKm: `របាយការណ៍បញ្ជីបុគ្គលិក (${range.labelKm})`,
        titleEn: `Employee Master Report - ${range.labelEn}`,
        file: `Employees_${range.fileTag}`,
        stats: [
          { label: 'បុគ្គលិកសរុប', value: rows.length, color: '#1e40af' },
          { label: 'កំពុងធ្វើការ', value: rows.filter(e => e.status === 'active').length, color: '#16a34a' },
          { label: 'មាន ប.ស.ស', value: rows.filter(hasEmpNssf).length, color: '#0891b2' },
          { label: 'ប្រកាសពន្ធ', value: rows.filter(hasEmpTax).length, color: '#d97706' }
        ],
        headers: ['អត្តលេខ', 'ឈ្មោះ', 'ថ្ងៃខែឆ្នាំកំណើត', 'ផ្នែក', 'មុខតំណែង', 'ថ្ងៃចូលធ្វើការ', 'អាយុកាលការងារ', 'ប.ស.ស', 'ប្រកាសពន្ធ', 'ស្ថានភាព'],
        rows: rows.map(e => [
          e.employee_id || e.code,
          e.full_name,
          e.date_of_birth || '-',
          getDeptName(e.department_id),
          getPosName(e.position_id),
          e.hire_date || '-',
          calculateYearsOfService(e.hire_date),
          hasEmpNssf(e) ? (getEmpNssfNo(e) || 'មាន') : 'គ្មាន',
          hasEmpTax(e) ? (e.tax_name || e.tax_tin || 'ប្រកាសពន្ធ') : 'មិនទាន់',
          e.status
        ])
      };
    },
    nssfTax: () => {
      const rows = getFilteredReportEmployees();
      return {
        titleKm: `របាយការណ៍ ប.ស.ស និង ប្រកាសពន្ធ (${range.labelKm})`,
        titleEn: `NSSF & Tax Declaration Report - ${range.labelEn}`,
        file: `NSSF_Tax_${range.fileTag}`,
        stats: [
          { label: 'មាន ប.ស.ស', value: rows.filter(hasEmpNssf).length, color: '#0891b2' },
          { label: 'គ្មាន ប.ស.ស', value: rows.filter(e => !hasEmpNssf(e)).length, color: '#dc2626' },
          { label: 'ប្រកាសពន្ធ', value: rows.filter(hasEmpTax).length, color: '#d97706' },
          { label: 'មិនទាន់ប្រកាស', value: rows.filter(e => !hasEmpTax(e)).length, color: '#64748b' }
        ],
        headers: ['កូដ', 'ឈ្មោះបុគ្គលិក', 'ថ្ងៃខែឆ្នាំកំណើត', 'ផ្នែក', 'អាយុកាលការងារ', 'មាន ប.ស.ស', 'លេខ ប.ស.ស', 'ប្រកាសពន្ធ', 'ឈ្មោះប្រកាសពន្ធ', 'លេខ TIN', 'បន្ទុក(ប្ដី/ប្រពន្ធ/កូន)'],
        rows: rows.map(e => [
          e.code,
          e.full_name,
          e.date_of_birth || '-',
          getDeptName(e.department_id),
          calculateYearsOfService(e.hire_date),
          hasEmpNssf(e) ? 'មាន' : 'គ្មាន',
          getEmpNssfNo(e) || '-',
          hasEmpTax(e) ? 'មាន' : 'គ្មាន',
          e.tax_name || '-',
          e.tax_tin || '-',
          `${e.tax_spouse ? 'មានប្ដី/ប្រពន្ធ' : 'គ្មាន'} / កូន ${e.tax_children || 0}`
        ])
      };
    },
    orgStructure: () => ({
      titleKm: `របាយការណ៍រចនាសម្ព័ន្ធ និងមុខតំណែង (${range.labelKm})`,
      titleEn: `Organization & Positions - ${range.labelEn}`,
      file: `Organization_${range.fileTag}`,
      stats: [
        { label: 'សាខា', value: DB.branches.length, color: '#1e40af' },
        { label: 'ផ្នែក', value: DB.departments.length, color: '#7c3aed' },
        { label: 'មុខតំណែង', value: DB.positions.length, color: '#059669' }
      ],
      headers: ['ផ្នែក', 'សាខា', 'ចំនួនបុគ្គលិកសកម្ម', 'ចំនួនមុខតំណែង'],
      rows: DB.departments.map(d => [
        locName(d),
        locName(DB.branches.find(b => b.id === d.branch_id)) || '-',
        DB.employees.filter(e => e.department_id === d.id && e.status !== 'resigned' && e.status !== 'terminated').length,
        DB.positions.filter(p => p.department_id === d.id).length
      ])
    }),
    attendanceRep: () => {
      const rows = (DB.attendance || []).filter(a => inReportPeriod(a.work_date, 'period'));
      return {
        titleKm: `របាយការណ៍វត្តមានបុគ្គលិក (${range.labelKm})`,
        titleEn: `Attendance Report - ${range.labelEn}`,
        file: `Attendance_${range.fileTag}`,
        stats: [
          { label: 'សរុបកំណត់ត្រា', value: rows.length, color: '#1e40af' },
          { label: 'មកធ្វើការ', value: rows.filter(a => a.status === 'present').length, color: '#16a34a' },
          { label: 'យឺត', value: rows.filter(a => a.status === 'late').length, color: '#d97706' },
          { label: 'អវត្តមាន', value: rows.filter(a => a.status === 'absent').length, color: '#dc2626' }
        ],
        headers: ['កាលបរិច្ឆេទ', 'បុគ្គលិក', 'ម៉ោងចូល', 'ម៉ោងចេញ', 'យឺត (នាទី)', 'ស្ថានភាព'],
        rows: rows.map(a => [a.work_date, getEmpName(a.employee_id), a.check_in || '-', a.check_out || '-', a.late_minutes || 0, a.status])
      };
    },
    leaveRep: () => {
      const rows = (DB.leaves || []).filter(l => inReportPeriod(l.start_date || l.created_at, 'period'));
      return {
        titleKm: `របាយការណ៍សុំច្បាប់ឈប់សម្រាក (${range.labelKm})`,
        titleEn: `Leave Report - ${range.labelEn}`,
        file: `Leaves_${range.fileTag}`,
        stats: [
          { label: 'សរុបសំណើ', value: rows.length, color: '#1e40af' },
          { label: 'អនុម័ត', value: rows.filter(l => l.status === 'approved').length, color: '#16a34a' },
          { label: 'រង់ចាំ', value: rows.filter(l => l.status === 'pending').length, color: '#d97706' }
        ],
        headers: ['កូដ', 'បុគ្គលិក', 'ចាប់ពីថ្ងៃ', 'ដល់ថ្ងៃ', 'ចំនួនថ្ងៃ', 'មូលហេតុ', 'ស្ថានភាព'],
        rows: rows.map(l => [l.code, getEmpName(l.employee_id), l.start_date, l.end_date, l.total_days, l.reason || '-', l.status])
      };
    },
    payrollRep: () => {
      const rows = (DB.payrolls || []).filter(p => {
        const payIso = `${p.period_year}-${String(p.period_month).padStart(2, '0')}-15`;
        return inReportPeriod(payIso, 'period');
      });
      const totalNet = rows.reduce((s, p) => s + (+p.net_salary || 0), 0);
      const totalTax = rows.reduce((s, p) => s + (+p.tax_amount || 0), 0);
      return {
        titleKm: `របាយការណ៍បើកប្រាក់បៀវត្សរ៍ (${range.labelKm})`,
        titleEn: `Payroll Summary - ${range.labelEn}`,
        file: `Payroll_${range.fileTag}`,
        stats: [
          { label: 'ចំនួនបុគ្គលិក', value: rows.length, color: '#1e40af' },
          { label: 'ពន្ធសរុប ($)', value: '$' + totalTax.toFixed(2), color: '#d97706' },
          { label: 'ប្រាក់ខែសុទ្ធសរុប ($)', value: '$' + totalNet.toFixed(2), color: '#16a34a' }
        ],
        headers: ['ខែ/ឆ្នាំ', 'បុគ្គលិក', 'ប្រាក់គោល ($)', 'ប.ស.ស ($)', 'ពន្ធ ($)', 'ប្រាក់សុទ្ធ ($)', 'ស្ថានភាព'],
        rows: rows.map(p => [`${p.period_month}/${p.period_year}`, getEmpName(p.employee_id), (+p.base_salary || 0).toFixed(2), (+p.nssf_employee || 0).toFixed(2), (+p.tax_amount || 0).toFixed(2), (+p.net_salary || 0).toFixed(2), p.status])
      };
    },
    deductionsRep: () => {
      const rows = (DB.employeeDeductions || []).filter(d => inReportPeriod(d.incident_date || d.created_at, 'period'));
      const lostCount = rows.filter(d => d.incident_type === 'lost').length;
      const dmgCount = rows.filter(d => d.incident_type === 'damaged').length;
      const totalDed = rows.reduce((s, d) => s + (+d.deduction_amount || 0), 0);
      const activeMonthly = rows.filter(d => d.status === 'deducting').reduce((s, d) => s + (+d.monthly_deduction || 0), 0);
      const stLabel = (st) => st === 'settled' ? 'ទូទាត់រួច (Settled)' : st === 'deducting' ? 'កំពុងកាត់ (Deducting)' : st === 'cancelled' ? 'បោះបង់' : 'រង់ចាំ';
      return {
        titleKm: `របាយការណ៍កាត់លុយបុគ្គលិក បាត់/ខូចសម្ភារៈ (${range.labelKm})`,
        titleEn: `Employee Salary Deductions - ${range.labelEn}`,
        file: `Salary_Deductions_${range.fileTag}`,
        stats: [
          { label: 'ករណីកាត់លុយសរុប', value: rows.length, color: '#1e40af' },
          { label: 'បាត់ / ខូចខាត', value: `${lostCount} / ${dmgCount}`, color: '#ea580c' },
          { label: 'ទឹកប្រាក់កាត់សរុប ($)', value: '$' + totalDed.toFixed(2), color: '#dc2626' },
          { label: 'កាត់ប្រចាំខែសកម្ម ($)', value: '$' + activeMonthly.toFixed(2), color: '#7c3aed' }
        ],
        headers: ['កូដ', 'បុគ្គលិក', 'ផ្នែក', 'ស្លាកលេខរថយន្ត', 'សម្ភារៈ', 'ប្រភេទ', 'រយៈពេលប្រើ', 'តម្លៃដើម ($)', 'អត្រា (%)', 'កាត់សរុប ($)', 'កាត់/ខែ ($)', 'ចំនួនខែ', 'កាត់ប្រាក់ខែ', 'ស្ថានភាព', 'ថ្ងៃកើតហេតុ', 'មូលហេតុ'],
        rows: rows.map(d => [
          d.code,
          `${d.employee_code ? d.employee_code + ' · ' : ''}${d.employee_name}`,
          d.department_name || '-',
          d.plate_no || '-',
          `${d.asset_code ? d.asset_code + ' · ' : ''}${d.asset_name}`,
          d.incident_type === 'lost' ? 'ធ្វើបាត់ (Lost)' : 'ធ្វើខូច (Damaged)',
          `${d.usage_months || 0} ខែ (${d.usage_days || 0} ថ្ងៃ)`,
          (+d.original_price || 0).toFixed(2),
          `${+d.charge_percent || 0}%`,
          (+d.deduction_amount || 0).toFixed(2),
          (+d.monthly_deduction || 0).toFixed(2),
          d.installment_months || 1,
          d.apply_to_payroll ? 'ស្វ័យប្រវត្តិ' : 'ផ្ទាល់',
          stLabel(d.status),
          d.incident_date || '-',
          d.reason || '-'
        ])
      };
    },
    contractsRep: () => {
      const rows = (DB.contracts || []).filter(c => inReportPeriod(c.start_date || c.created_at, 'asof'));
      return {
        titleKm: `របាយការណ៍កិច្ចសន្យា (${range.labelKm})`,
        titleEn: `Contracts Report - ${range.labelEn}`,
        file: `Contracts_${range.fileTag}`,
        stats: [
          { label: 'កិច្ចសន្យាសរុប', value: rows.length, color: '#1e40af' },
          { label: 'សកម្ម', value: rows.filter(c => c.status === 'active').length, color: '#16a34a' }
        ],
        headers: ['កូដ', 'ចំណងជើង', 'ប្រភេទ', 'ភាគី', 'ថ្ងៃចាប់ផ្ដើម', 'ថ្ងៃបញ្ចប់', 'តម្លៃ ($)', 'ស្ថានភាព'],
        rows: rows.map(c => [c.code, c.title, c.type, c.party || '-', c.start_date || '-', c.end_date || '-', (+c.value || 0).toFixed(2), c.status])
      };
    },
    documentsRep: () => {
      const rows = (DB.documents || []).filter(d => inReportPeriod(d.uploaded_at || d.created_at, 'period'));
      return {
        titleKm: `របាយការណ៍ឯកសារ (${range.labelKm})`,
        titleEn: `Documents Report - ${range.labelEn}`,
        file: `Documents_${range.fileTag}`,
        stats: [{ label: 'ឯកសារសរុប', value: rows.length, color: '#1e40af' }],
        headers: ['កូដ', 'ចំណងជើង', 'ឈ្មោះឯកសារ', 'ប្រភេទ', 'ទំហំ'],
        rows: rows.map(d => [d.code, d.title, d.file_name || '-', d.category || d.type || '-', d.size || '-'])
      };
    },
    vehiclesRep: () => {
      const rows = (DB.vehicles || []).filter(v => inReportPeriod(v.maintenance_date, 'period'));
      const totalCost = rows.reduce((s, v) => s + (+v.cost || 0), 0);
      return {
        titleKm: `របាយការណ៍រថយន្ត & ជួសជុល (${range.labelKm})`,
        titleEn: `Vehicles Report - ${range.labelEn}`,
        file: `Vehicles_${range.fileTag}`,
        stats: [
          { label: 'កំណត់ត្រាសរុប', value: rows.length, color: '#1e40af' },
          { label: 'ចំណាយជួសជុល ($)', value: '$' + totalCost.toFixed(2), color: '#dc2626' }
        ],
        headers: ['ស្លាកលេខ', 'ប្រភេទរថយន្ត', 'អ្នកបើកបរ', 'កាលបរិច្ឆេទ', 'ប្រភេទថែទាំ', 'គីឡូម៉ែត្រ', 'ថ្លៃចំណាយ ($)', 'ស្ថានភាព'],
        rows: rows.map(v => [v.plate_no, v.vehicle_type || '-', v.driver_name || '-', v.maintenance_date || '-', v.maint_type || '-', v.odometer || 0, (+v.cost || 0).toFixed(2), v.status])
      };
    },
    suppliersRep: () => ({
      titleKm: `បញ្ជីអ្នកផ្គត់ផ្គង់ (${range.labelKm})`,
      titleEn: `Suppliers Directory - ${range.labelEn}`,
      file: `Suppliers_${range.fileTag}`,
      stats: [{ label: 'អ្នកផ្គត់ផ្គង់សរុប', value: (DB.suppliers || []).length, color: '#0d9488' }],
      headers: ['កូដ', 'ឈ្មោះ', 'ទូរស័ព្ទ', 'អ៊ីមែល', 'អាសយដ្ឋាន', 'ស្ថានភាព'],
      rows: (DB.suppliers || []).map(s => [s.code, s.name || locName(s), s.phone || '-', s.email || '-', s.address || '-', s.status || 'active'])
    }),
    purchaseOrdersRep: () => {
      const rows = (DB.purchaseOrders || []).filter(p => inReportPeriod(p.created_at || p.expected_date, 'period'));
      const total = rows.reduce((s, p) => s + (+p.total || 0), 0);
      return {
        titleKm: `របាយការណ៍ការបញ្ជាទិញ PO (${range.labelKm})`,
        titleEn: `Purchase Orders - ${range.labelEn}`,
        file: `PurchaseOrders_${range.fileTag}`,
        stats: [
          { label: 'ចំនួន PO', value: rows.length, color: '#1e40af' },
          { label: 'ទឹកប្រាក់សរុប ($)', value: '$' + total.toFixed(2), color: '#16a34a' }
        ],
        headers: ['លេខ PO', 'អ្នកផ្គត់ផ្គង់', 'ចំនួនមុខ', 'ទឹកប្រាក់ ($)', 'ថ្ងៃរំពឹងទទួល', 'ស្ថានភាព'],
        rows: rows.map(p => [p.code, (DB.suppliers.find(s => s.id === p.supplier_id)?.name || '-'), p.items || 0, (+p.total || 0).toFixed(2), p.expected_date || '-', p.status])
      };
    },
    budgetVsActual: () => {
      const plans = DB.budgets || [];
      const overall = computeOverallBudgetStats();
      return {
        titleKm: `របាយការណ៍ថវិកា និងការចំណាយជាក់ស្ដែង (${range.labelKm})`,
        titleEn: `Budget vs Actual Report - ${range.labelEn}`,
        file: `Budget_vs_Actual_${range.fileTag}`,
        stats: [
          { label: 'ផែនការថវិកាសកម្ម', value: plans.length, color: '#0f766e' },
          { label: 'ថវិកាសរុប ($)', value: '$' + overall.totalAllocated.toFixed(2), color: '#1e40af' },
          { label: 'ចំណាយជាក់ស្ដែង ($)', value: '$' + overall.totalSpent.toFixed(2), color: '#d97706' },
          { label: 'នៅសល់ ($)', value: '$' + overall.remaining.toFixed(2), color: overall.remaining < 0 ? '#dc2626' : '#16a34a' }
        ],
        headers: ['កូដ', 'ឈ្មោះផែនការ', 'ប្រភេទ', 'រយៈពេល', 'ថវិកាអនុញ្ញាត ($)', 'ចំណាយជាក់ស្ដែង ($)', 'នៅសល់ ($)', 'ភាគរយ (%)'],
        rows: plans.map(b => {
          const s = computeBudgetActualBreakdown(b);
          return [b.code, b.title, getBudgetCategoryLabel(b.category), `${b.period_type} (${b.period_value})`, Number(b.allocated_amount || 0).toFixed(2), s.spent.toFixed(2), s.remaining.toFixed(2), s.pct.toFixed(1) + '%'];
        })
      };
    },
    autoAlertsRep: () => {
      const alerts = generateAutoNotifications();
      return {
        titleKm: `របាយការណ៍ការជូនដំណឹង និងហានិភ័យបច្ចុប្បន្ន`,
        titleEn: `Active System Alerts Report`,
        file: `System_Alerts_${new Date().toISOString().split('T')[0]}`,
        stats: [
          { label: 'សរុបការជូនដំណឹង', value: alerts.length, color: '#1e40af' },
          { label: 'បន្ទាន់', value: alerts.filter(a => a.severity === 'critical').length, color: '#dc2626' },
          { label: 'ព្រមាន', value: alerts.filter(a => a.severity === 'warning').length, color: '#d97706' }
        ],
        headers: ['កម្រិត', 'ប្រភេទ', 'ចំណងជើង', 'ព័ត៌មានលម្អិត', 'ស្ថានភាព'],
        rows: alerts.map(a => [a.severity.toUpperCase(), a.category, a.title, a.desc, a.isRead ? 'Read' : 'Unread'])
      };
    },
    auditLogsRep: () => {
      const rows = (DB.auditLogs || []).filter(a => inReportPeriod(a.created_at, 'period'));
      return {
        titleKm: `របាយការណ៍សវនកម្មប្រព័ន្ធ (${range.labelKm})`,
        titleEn: `Audit Trail Report - ${range.labelEn}`,
        file: `AuditLogs_${range.fileTag}`,
        stats: [{ label: 'សកម្មភាពសរុប', value: rows.length, color: '#334155' }],
        headers: ['កាលបរិច្ឆេទ', 'អ្នកប្រើប្រាស់', 'ផ្នែក', 'សកម្មភាព', 'ការពិពណ៌នា'],
        rows: rows.slice(0, 300).map(a => [String(a.created_at || '').slice(0, 19).replace('T', ' '), getUserName(a.user_id) || '-', a.module, a.action, a.description || '-'])
      };
    }
  };

  window._lastReportBuilders = builders;

  const rep = builders[reportId]?.();
  if (!rep) return toast('❌ មិនមានទិន្នន័យ', 'error');
  if (!rep.rows.length) return toast(`❌ គ្មានទិន្នន័យសម្រាប់ ${range.labelKm}`, 'error');

  if (format === 'excel') {
    const excelData = rep.rows.map(r => {
      const obj = {};
      rep.headers.forEach((h, idx) => { obj[h] = r[idx]; });
      return obj;
    });
    exportXLSX(excelData, rep.file);
  } else {
    openGenericReportPDF(rep.titleKm, rep.titleEn, rep.stats, [rep.headers], rep.rows);
  }
}

function exportAllReportsWorkbook() {
  const range = getReportPeriodRange();
  const wb = XLSX.utils.book_new();
  const addSheet = (name, rows) => {
    const data = rows.length ? rows : [{ 'Info': `No data for ${range.labelEn}` }];
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(data), name.slice(0, 31));
  };
  const filteredEmps = getFilteredReportEmployees();
  addSheet('Employees', filteredEmps.map(e => ({ Code: e.code, Name: e.full_name, DOB: e.date_of_birth || '', Dept: getDeptName(e.department_id), ServiceDuration: calculateYearsOfService(e.hire_date), NSSF: hasEmpNssf(e) ? (getEmpNssfNo(e) || 'Yes') : 'No', TaxDeclared: hasEmpTax(e) ? (e.tax_name || e.tax_tin || 'Yes') : 'No', Status: e.status })));
  addSheet('Attendance', (DB.attendance || []).filter(a => inReportPeriod(a.work_date, 'period')).map(a => ({ Date: a.work_date, Employee: getEmpName(a.employee_id), CheckIn: a.check_in || '', CheckOut: a.check_out || '', Status: a.status })));
  addSheet('Leaves', (DB.leaves || []).filter(l => inReportPeriod(l.start_date || l.created_at, 'period')).map(l => ({ Code: l.code, Employee: getEmpName(l.employee_id), Start: l.start_date, End: l.end_date, Days: l.total_days, Status: l.status })));
  addSheet('Payroll', (DB.payrolls || []).filter(p => inReportPeriod(`${p.period_year}-${String(p.period_month).padStart(2,'0')}-15`, 'period')).map(p => ({ Month: `${p.period_month}/${p.period_year}`, Employee: getEmpName(p.employee_id), Base: p.base_salary, NSSF: p.nssf_employee, Tax: p.tax_amount, Net: p.net_salary })));
  addSheet('SalaryDeductions', (DB.employeeDeductions || []).filter(d => inReportPeriod(d.incident_date || d.created_at, 'period')).map(d => ({ Code: d.code, EmployeeCode: d.employee_code || '', Employee: d.employee_name, Department: d.department_name || '', PlateNo: d.plate_no || '', AssetCode: d.asset_code || '', Asset: d.asset_name, Type: d.incident_type, UsageMonths: d.usage_months, OriginalPrice: d.original_price, ChargePct: d.charge_percent, DeductionAmount: d.deduction_amount, MonthlyDeduction: d.monthly_deduction, Months: d.installment_months, PayrollAuto: d.apply_to_payroll ? 'Yes' : 'No', Status: d.status, IncidentDate: d.incident_date, Reason: d.reason || '' })));
  addSheet('Contracts', (DB.contracts || []).filter(c => inReportPeriod(c.start_date || c.created_at, 'asof')).map(c => ({ Code: c.code, Title: c.title, Party: c.party, Start: c.start_date, End: c.end_date, Status: c.status })));
  addSheet('Assets', (DB.assets || []).filter(a => inReportPeriod(a.purchase_date || a.created_at, 'asof')).map(a => ({ Code: a.asset_id, Item: a.item_name, Category: a.category_name, Holder: a.current_holder_name || '', Price: a.purchase_price, Status: a.status })));
  addSheet('Vehicles', (DB.vehicles || []).filter(v => inReportPeriod(v.maintenance_date, 'period')).map(v => ({ Plate: v.plate_no, Driver: v.driver_name, Date: v.maintenance_date, Cost: v.cost, Status: v.status })));
  addSheet('Inventory', (DB.inventory || []).map(i => ({ Code: i.code, Name: locName(i), Qty: i.quantity, UnitPrice: i.unit_price, Total: (i.quantity || 0) * (i.unit_price || 0) })));
  addSheet('PurchaseOrders', (DB.purchaseOrders || []).filter(p => inReportPeriod(p.created_at || p.expected_date, 'period')).map(p => ({ Code: p.code, Total: p.total, Expected: p.expected_date, Status: p.status })));
  addSheet('Budgets', (DB.budgets || []).map(b => { const s = computeBudgetActualBreakdown(b); return { Code: b.code, Title: b.title, Category: b.category, Period: `${b.period_type}:${b.period_value}`, Allocated: b.allocated_amount, Spent: s.spent, Remaining: s.remaining, Pct: s.pct.toFixed(1)+'%' }; }));
  addSheet('Expenses', (DB.expenses || []).filter(x => inReportPeriod(x.expense_date || x.created_at, 'period')).map(x => ({ Code: x.code, Title: x.title, Category: x.category, Date: x.expense_date, Amount: x.amount, Vendor: x.vendor || '' })));
  addSheet('AuditLogs', (DB.auditLogs || []).filter(a => inReportPeriod(a.created_at, 'period')).map(a => ({ Date: a.created_at, Module: a.module, Action: a.action, Description: a.description })));
  XLSX.writeFile(wb, `SOKAN_All_Reports_${range.fileTag}.xlsx`);
  toast('✅ ទាញយករបាយការណ៍សរុបរួចរាល់!');
}
// =====================================================
// ✅ 1. STOCK BALANCE REPORT
// =====================================================
function exportStockBalanceExcel() {
  if (!DB.inventory.length) return toast('❌ ' + t('empNoData'), 'error');
  
  const data = DB.inventory.map(i => ({
    [t('code')]: i.code,
    [t('name')]: locName(i),
    [t('category')]: getCatalogLabel(INVENTORY_CATEGORIES, i.category),
    [t('unit')]: getCatalogLabel(INVENTORY_UNITS, i.unit),
    [t('invQty')]: i.quantity,
    [t('invMin')]: i.min_stock,
    [t('invMax')]: i.max_stock,
    [t('invPrice') + ' ($)']: i.unit_price,
    [t('totalValue') + ' ($)']: i.quantity * i.unit_price,
    [t('location')]: i.location_name || ''
  }));
  
  exportXLSX(data, 'Stock_Balance');
}

function exportStockBalancePDF() {
  openStockBalancePDF();
}

function openStockBalancePDF() {
  if (!DB.inventory.length) return toast('❌ ' + t('empNoData'), 'error');
  
  const totalValue = DB.inventory.reduce((s,i) => s + (i.quantity * i.unit_price), 0);
  
  openGenericReportPDF(
    'របាយការណ៍សមតុល្យស្តុក',
    'Stock Balance Report',
    [
      { label: t('invTotalItems'), value: DB.inventory.length, color: '#1e40af' },
      { label: t('invValue'), value: '$' + totalValue.toLocaleString(), color: '#16a34a' },
      { label: t('invLowBadge'), value: DB.inventory.filter(i => i.quantity > 0 && i.quantity <= i.min_stock).length, color: '#ca8a04' },
      { label: t('invOutBadge'), value: DB.inventory.filter(i => i.quantity === 0).length, color: '#dc2626' }
    ],
    [[t('code'), t('name'), t('invQty'), t('invMin'), t('invPrice'), t('totalValue'), t('location')]],
    DB.inventory.map(i => [
      i.code, locName(i), i.quantity, i.min_stock,
      '$' + Number(i.unit_price || 0).toFixed(2), '$' + (i.quantity * Number(i.unit_price || 0)).toFixed(2),
      i.location_name || '-'
    ])
  );
}

// =====================================================
// ✅ 2. ASSET REGISTER REPORT
// =====================================================
function exportAssetRegisterExcel() {
  if (!DB.assets.length) return toast('❌ ' + t('empNoData'), 'error');
  
  const data = DB.assets.map(a => {
    const cat = DB.assetCategories.find(c => c.id === a.category_id || c.name === a.category_name);
    const loc = DB.assetLocations.find(l => l.id === a.location_id);
    return {
      [t('assetCode')]: a.asset_id,
      [t('assetName')]: locName({ name: a.item_name, name_km: a.item_name_km, name_en: a.item_name_en }),
      [t('assetCategory')]: cat ? locName(cat) : (a.category_name || ''),
      'Brand': a.brand || '',
      'Model': a.model || '',
      [t('assetSerial')]: a.serial_number || '',
      [t('assetPurchaseDate')]: a.purchase_date || '',
      [t('assetPurchasePrice') + ' ($)']: a.purchase_price || 0,
      [t('status')]: locAssetStatus(a.status),
      [t('location')]: loc ? locName(loc) : (a.location_name || ''),
      [t('assetHolder')]: a.current_holder_name || ''
    };
  });
  
  exportXLSX(data, 'Asset_Register');
}

function exportAssetRegisterPDF() {
  if (!DB.assets.length) return toast('❌ ' + t('empNoData'), 'error');
  
  const totalValue = DB.assets.reduce((s,a) => s + (a.purchase_price || 0), 0);
  
  openGenericReportPDF(
    'របាយការណ៍បញ្ជីសម្ភារៈ',
    'Asset Register',
    [
      { label: t('dashTotalAssets'), value: DB.assets.length, color: '#1e40af' },
      { label: t('stInUse'), value: DB.assets.filter(a => a.status === 'in_use').length, color: '#16a34a' },
      { label: t('stInStock'), value: DB.assets.filter(a => a.status === 'in_stock').length, color: '#0891b2' },
      { label: t('totalValue'), value: '$' + totalValue.toLocaleString(), color: '#7c3aed' }
    ],
    [[t('assetCode'), t('assetName'), t('assetCategory'), t('assetSerial'), t('assetPurchasePrice'), t('status'), t('location')]],
    DB.assets.map(a => {
      const cat = DB.assetCategories.find(c => c.id === a.category_id || c.name === a.category_name);
      const loc = DB.assetLocations.find(l => l.id === a.location_id);
      return [
        a.asset_id, locName({ name: a.item_name, name_km: a.item_name_km, name_en: a.item_name_en }),
        cat ? locName(cat) : (a.category_name || '-'),
        a.serial_number || '-', '$' + (a.purchase_price || 0).toFixed(2),
        locAssetStatus(a.status),
        loc ? locName(loc) : (a.location_name || '-')
      ];
    })
  );
}

// =====================================================
// ✅ 3. ASSET BY EMPLOYEE
// =====================================================
function exportAssetByEmployeeExcel() {
  const data = [];
  DB.employees.forEach(emp => {
    const assets = DB.assets.filter(a => a.current_holder_id === emp.id);
    if (assets.length) {
      assets.forEach(a => {
        data.push({
          [t('employee')]: emp.full_name,
          [t('empID')]: emp.employee_id,
          [t('department')]: getDeptName(emp.department_id),
          [t('assetCode')]: a.asset_id,
          [t('assetName')]: locName({ name: a.item_name, name_km: a.item_name_km, name_en: a.item_name_en }),
          [t('assetSerial')]: a.serial_number || '',
          [t('assetPurchasePrice') + ' ($)']: a.purchase_price || 0
        });
      });
    }
  });
  
  if (!data.length) return toast('❌ ' + t('empNoData'), 'error');
  exportXLSX(data, 'Asset_by_Employee');
}

function exportAssetByEmployeePDF() {
  const rows = [];
  DB.employees.forEach(emp => {
    const assets = DB.assets.filter(a => a.current_holder_id === emp.id);
    if (assets.length) {
      rows.push([emp.full_name, getDeptName(emp.department_id), assets.length, 
        assets.map(a => a.asset_id).join(', ')]);
    }
  });
  
  if (!rows.length) return toast('❌ ' + t('empNoData'), 'error');
  
  openGenericReportPDF(
    'របាយការណ៍សម្ភារៈតាមបុគ្គលិក',
    'Asset by Employee',
    [{ label: t('assetHolder'), value: rows.length, color: '#1e40af' }],
    [[t('employee'), t('department'), t('invQty'), t('assetCode')]],
    rows
  );
}

// =====================================================
// ✅ 4. ASSET BY DEPARTMENT
// =====================================================
function exportAssetByDepartmentExcel() {
  const data = [];
  DB.departments.forEach(dept => {
    const emps = DB.employees.filter(e => e.department_id === dept.id);
    const assetCount = DB.assets.filter(a => 
      emps.some(e => e.id === a.current_holder_id)
    ).length;
    if (assetCount) {
      data.push({
        [t('department')]: locName(dept),
        [t('code')]: dept.code,
        [t('employees_plural')]: emps.length,
        [t('assets')]: assetCount
      });
    }
  });
  
  if (!data.length) return toast('❌ ' + t('empNoData'), 'error');
  exportXLSX(data, 'Asset_by_Department');
}

function exportAssetByDepartmentPDF() {
  const rows = [];
  DB.departments.forEach(dept => {
    const emps = DB.employees.filter(e => e.department_id === dept.id);
    const assets = DB.assets.filter(a => emps.some(e => e.id === a.current_holder_id));
    if (assets.length) {
      rows.push([locName(dept), dept.code, emps.length, assets.length]);
    }
  });
  
  if (!rows.length) return toast('❌ ' + t('empNoData'), 'error');
  
  openGenericReportPDF(
    'របាយការណ៍សម្ភារៈតាមផ្នែក',
    'Asset by Department',
    [{ label: t('department'), value: rows.length, color: '#1e40af' }],
    [[t('department'), t('code'), t('employees_plural'), t('assets')]],
    rows
  );
}

// =====================================================
// ✅ 5. ASSET BY LOCATION
// =====================================================
function exportAssetByLocationExcel() {
  const data = [];
  DB.assetLocations.forEach(loc => {
    const assets = DB.assets.filter(a => a.location_id === loc.id);
    if (assets.length) {
      data.push({
        [t('location')]: locName(loc),
        [t('code')]: loc.code,
        [t('category')]: loc.type,
        [t('dashTotalAssets')]: assets.length,
        [t('totalValue') + ' ($)']: assets.reduce((s,a) => s + (a.purchase_price || 0), 0)
      });
    }
  });
  
  if (!data.length) return toast('❌ ' + t('empNoData'), 'error');
  exportXLSX(data, 'Asset_by_Location');
}

function exportAssetByLocationPDF() {
  const rows = [];
  DB.assetLocations.forEach(loc => {
    const assets = DB.assets.filter(a => a.location_id === loc.id);
    if (assets.length) {
      const total = assets.reduce((s,a) => s + (a.purchase_price || 0), 0);
      rows.push([locName(loc), loc.code, loc.type, assets.length, '$' + total.toFixed(2)]);
    }
  });
  
  if (!rows.length) return toast('❌ ' + t('empNoData'), 'error');
  
  openGenericReportPDF(
    'របាយការណ៍សម្ភារៈតាមទីតាំង',
    'Asset by Location',
    [{ label: t('location'), value: rows.length, color: '#1e40af' }],
    [[t('location'), t('code'), t('category'), t('invQty'), t('totalValue')]],
    rows
  );
}

// =====================================================
// ✅ 6. STOCK MOVEMENT REPORT
// =====================================================
function exportStockMovementExcel() {
  const movements = DB.inventoryMovements || [];
  if (!movements.length) return toast('❌ ' + t('empNoData'), 'error');
  
  const data = movements.map(m => {
    const item = DB.inventory.find(x => x.id === m.item_id || x.code === m.code);
    return {
      [t('code')]: m.code,
      [t('name')]: item ? locName(item) : (m.name || ''),
      [t('invMovementType')]: getCatalogLabel(STOCK_MOVEMENT_TYPES, m.type),
      [t('invQty')]: m.quantity,
      'Before': m.before_qty,
      'After': m.after_qty,
      [t('invReference')]: m.reference || m.ref || '',
      [t('notes')]: m.note || '',
      [t('date')]: new Date(m.created_at).toLocaleString(getDateLocale())
    };
  });
  
  exportXLSX(data, 'Stock_Movement');
}

function exportStockMovementPDF() {
  const movements = DB.inventoryMovements || [];
  if (!movements.length) return toast('❌ ' + t('empNoData'), 'error');
  
  openGenericReportPDF(
    'របាយការណ៍ចលនាស្តុក',
    'Stock Movement Report',
    [
      { label: t('invMovement'), value: movements.length, color: '#1e40af' },
      { label: t('invStockIn'), value: movements.filter(m => m.type === 'in').length, color: '#16a34a' },
      { label: t('invStockOut'), value: movements.filter(m => m.type === 'out').length, color: '#dc2626' }
    ],
    [[t('date'), t('code'), t('name'), t('invMovementType'), t('invQty'), 'Balance']],
    movements.slice(0, 100).map(m => {
      const item = DB.inventory.find(x => x.id === m.item_id || x.code === m.code);
      return [
        new Date(m.created_at).toLocaleDateString(getDateLocale()),
        m.code, item ? locName(item) : (m.name || '-'),
        getCatalogLabel(STOCK_MOVEMENT_TYPES, m.type), m.quantity, m.after_qty
      ];
    })
  );
}

// =====================================================
// ✅ 7. ISSUE & RETURN REPORT
// =====================================================
function exportIssueReturnExcel() {
  const data = [];
  (DB.assetIssues || []).forEach(i => {
    data.push({
      [t('category')]: 'ISSUE',
      [t('code')]: i.code,
      [t('assetName')]: i.asset_name,
      [t('employee')]: i.employee_name,
      [t('date')]: i.issue_date,
      [t('status')]: locAssetStatus(i.status)
    });
  });
  (DB.assetReturns || []).forEach(r => {
    data.push({
      [t('category')]: 'RETURN',
      [t('code')]: r.code,
      [t('assetName')]: r.asset_name,
      [t('employee')]: r.employee_name,
      [t('date')]: r.return_date,
      [t('status')]: locAssetCondition(r.condition)
    });
  });
  
  if (!data.length) return toast('❌ ' + t('empNoData'), 'error');
  exportXLSX(data, 'Issue_Return');
}

function exportIssueReturnPDF() {
  const issues = DB.assetIssues || [];
  const returns = DB.assetReturns || [];
  if (!issues.length && !returns.length) return toast('❌ ' + t('empNoData'), 'error');
  
  openGenericReportPDF(
    'របាយការណ៍ប្រគល់ & ប្រគល់ត្រឡប់',
    'Issue & Return Report',
    [
      { label: t('assetIssue'), value: issues.length, color: '#1e40af' },
      { label: t('stActive'), value: issues.filter(i => i.status === 'active').length, color: '#16a34a' },
      { label: t('assetReturn'), value: returns.length, color: '#ca8a04' }
    ],
    [[t('category'), t('code'), t('assetName'), t('employee'), t('date')]],
    [
      ...issues.map(i => [t('assetIssue'), i.code, i.asset_name, i.employee_name, i.issue_date]),
      ...returns.map(r => [t('assetReturn'), r.code, r.asset_name, r.employee_name, r.return_date])
    ]
  );
}

// =====================================================
// ✅ 8. LOST / DAMAGED REPORT
// =====================================================
function exportLostDamagedExcel() {
  const lost = DB.assetLost || [];
  const damaged = DB.assetDamages || [];
  const data = [];
  
  lost.forEach(l => data.push({
    [t('category')]: t('stLost'), [t('assetName')]: l.asset_name, [t('employee')]: l.employee_name,
    [t('date')]: l.date_lost, [t('notes')]: l.description, [t('price') + ' ($)']: l.cost
  }));
  damaged.forEach(d => data.push({
    [t('category')]: t('stDamaged'), [t('assetName')]: d.asset_name, [t('employee')]: d.user_name,
    [t('date')]: d.damage_date, [t('notes')]: d.description, [t('price') + ' ($)']: d.repair_cost
  }));
  
  if (!data.length) return toast('❌ ' + t('empNoData'), 'error');
  exportXLSX(data, 'Lost_Damaged');
}

function exportLostDamagedPDF() {
  const lost = DB.assetLost || [];
  const damaged = DB.assetDamages || [];
  if (!lost.length && !damaged.length) return toast('❌ ' + t('empNoData'), 'error');
  
  openGenericReportPDF(
    'របាយការណ៍បាត់/ខូច',
    'Lost & Damaged Report',
    [
      { label: t('stLost'), value: lost.length, color: '#dc2626' },
      { label: t('stDamaged'), value: damaged.length, color: '#f97316' }
    ],
    [[t('category'), t('assetName'), t('employee'), t('date'), t('price') + ' ($)']],
    [
      ...lost.map(l => [t('stLost'), l.asset_name, l.employee_name, l.date_lost, l.cost]),
      ...damaged.map(d => [t('stDamaged'), d.asset_name, d.user_name, d.damage_date, d.repair_cost])
    ]
  );
}

// =====================================================
// ✅ 9. REPAIR COST REPORT
// =====================================================
function exportRepairCostExcel() {
  const maintenance = DB.assetMaintenance || [];
  if (!maintenance.length) return toast('❌ ' + t('empNoData'), 'error');
  
  const data = maintenance.map(m => ({
    [t('assetCode')]: m.asset_code, [t('assetName')]: m.asset_name,
    [t('vehProblem')]: m.problem, 'Technician': m.technician,
    [t('vehCost')]: m.cost, [t('date')]: m.repair_date, [t('status')]: m.status
  }));
  
  exportXLSX(data, 'Repair_Cost');
}

function exportRepairCostPDF() {
  const maintenance = DB.assetMaintenance || [];
  if (!maintenance.length) return toast('❌ ' + t('empNoData'), 'error');
  
  const totalCost = maintenance.reduce((s,m) => s + (m.cost || 0), 0);
  
  openGenericReportPDF(
    'របាយការណ៍ថ្លៃជួសជុល',
    'Repair Cost Report',
    [
      { label: t('vehTotalReports'), value: maintenance.length, color: '#1e40af' },
      { label: t('vehCost'), value: '$' + totalCost.toFixed(2), color: '#dc2626' }
    ],
    [[t('assetCode'), t('assetName'), t('vehProblem'), 'Technician', t('vehCost'), t('date')]],
    maintenance.map(m => [
      m.asset_code, m.asset_name, m.problem, m.technician || '-',
      '$' + (m.cost || 0).toFixed(2), m.repair_date || '-'
    ])
  );
}

// =====================================================
// ✅ 10. WARRANTY EXPIRY REPORT
// =====================================================
function exportWarrantyExpiryExcel() {
  const assets = DB.assets.filter(a => a.warranty_expiry);
  if (!assets.length) return toast('❌ ' + t('empNoData'), 'error');
  
  const data = assets.map(a => {
    const daysLeft = Math.ceil((new Date(a.warranty_expiry) - new Date()) / (1000*60*60*24));
    return {
      [t('assetCode')]: a.asset_id,
      [t('assetName')]: locName({ name: a.item_name, name_km: a.item_name_km, name_en: a.item_name_en }),
      [t('assetSerial')]: a.serial_number || '',
      [t('assetWarranty')]: a.warranty_expiry,
      'Days Left': daysLeft,
      [t('status')]: daysLeft < 0 ? t('stExpired') : daysLeft < 30 ? t('conExpiringSoon') : t('stNormal')
    };
  }).sort((a,b) => a['Days Left'] - b['Days Left']);
  
  exportXLSX(data, 'Warranty_Expiry');
}

function exportWarrantyExpiryPDF() {
  const assets = DB.assets.filter(a => a.warranty_expiry);
  if (!assets.length) return toast('❌ ' + t('empNoData'), 'error');
  
  const sorted = assets.map(a => {
    const days = Math.ceil((new Date(a.warranty_expiry) - new Date()) / (1000*60*60*24));
    return { ...a, daysLeft: days };
  }).sort((a,b) => a.daysLeft - b.daysLeft);
  
  openGenericReportPDF(
    'របាយការណ៍ការធានាផុតកំណត់',
    'Warranty Expiry Report',
    [
      { label: t('total'), value: assets.length, color: '#1e40af' },
      { label: t('stExpired'), value: sorted.filter(a => a.daysLeft < 0).length, color: '#dc2626' },
      { label: t('conExpiringSoon'), value: sorted.filter(a => a.daysLeft >= 0 && a.daysLeft < 30).length, color: '#f59e0b' }
    ],
    [[t('assetCode'), t('assetName'), t('assetSerial'), t('assetWarranty'), t('leaveDays')]],
    sorted.map(a => [
      a.asset_id, locName({ name: a.item_name, name_km: a.item_name_km, name_en: a.item_name_en }), a.serial_number || '-',
      a.warranty_expiry, a.daysLeft < 0 ? t('stExpired') : a.daysLeft + (currentLang === 'km' ? ' ថ្ងៃ' : ' days')
    ])
  );
}

// =====================================================
// ✅ 11. PHYSICAL STOCK COUNT
// =====================================================
function exportStockCountExcel() {
  const counts = DB.assetStockCounts || [];
  if (!counts.length) return toast('❌ ' + t('empNoData'), 'error');
  
  const data = counts.map(c => ({
    [t('code')]: c.item_code, [t('name')]: c.item_name,
    'System Qty': c.system_qty, 'Physical Qty': c.physical_qty,
    'Variance': c.physical_qty - c.system_qty,
    [t('leaveReason')]: c.reason, [t('date')]: c.count_date
  }));
  
  exportXLSX(data, 'Stock_Count');
}

function exportStockCountPDF() {
  const counts = DB.assetStockCounts || [];
  if (!counts.length) return toast('❌ ' + t('empNoData'), 'error');
  
  openGenericReportPDF(
    'របាយការណ៍រាប់ស្តុក',
    'Physical Stock Count Report',
    [
      { label: t('total'), value: counts.length, color: '#1e40af' },
      { label: 'Variance', value: counts.filter(c => c.system_qty !== c.physical_qty).length, color: '#dc2626' }
    ],
    [[t('code'), t('name'), 'System', 'Physical', 'Variance', t('date')]],
    counts.map(c => [
      c.item_code, c.item_name, c.system_qty, c.physical_qty,
      c.physical_qty - c.system_qty, c.count_date
    ])
  );
}

// =====================================================
// ✅ 12. DISPOSAL REPORT
// =====================================================
function exportDisposalExcel() {
  const disposals = DB.assetDisposals || [];
  if (!disposals.length) return toast('❌ ' + t('empNoData'), 'error');
  
  const data = disposals.map(d => ({
    [t('assetCode')]: d.asset_code, [t('assetName')]: d.asset_name,
    [t('assetPurchasePrice') + ' ($)']: d.purchase_value, 'Disposal Value ($)': d.disposal_value,
    [t('date')]: d.disposal_date, [t('leaveReason')]: d.reason,
    'Method': d.disposal_method
  }));
  
  exportXLSX(data, 'Disposal');
}

function exportDisposalPDF() {
  const disposals = DB.assetDisposals || [];
  if (!disposals.length) return toast('❌ ' + t('empNoData'), 'error');
  
  openGenericReportPDF(
    'របាយការណ៍បោះបង់',
    'Disposal Report',
    [
      { label: t('total'), value: disposals.length, color: '#1e40af' },
      { label: t('assetPurchasePrice'), value: '$' + disposals.reduce((s,d) => s + (d.purchase_value || 0), 0).toLocaleString(), color: '#dc2626' }
    ],
    [[t('assetCode'), t('assetName'), t('assetPurchasePrice'), t('date'), t('leaveReason')]],
    disposals.map(d => [
      d.asset_code, d.asset_name, '$' + (d.purchase_value || 0).toFixed(2),
      d.disposal_date, d.reason || '-'
    ])
  );
}

// =====================================================
// ✅ 13. MONTHLY INVENTORY REPORT
// =====================================================
function exportMonthlyInventoryExcel() {
  const now = new Date();
  const data = DB.inventory.map(i => ({
    [t('code')]: i.code,
    [t('name')]: locName(i),
    [t('category')]: getCatalogLabel(INVENTORY_CATEGORIES, i.category),
    [t('invQty')]: i.quantity,
    [t('invPrice') + ' ($)']: i.unit_price,
    [t('totalValue') + ' ($)']: i.quantity * i.unit_price,
    [t('payMonth')]: now.getMonth() + 1,
    [t('payYear')]: now.getFullYear()
  }));
  
  if (!data.length) return toast('❌ ' + t('empNoData'), 'error');
  exportXLSX(data, `Monthly_Inventory_${now.getFullYear()}_${now.getMonth()+1}`);
}

function exportMonthlyInventoryPDF() {
  if (!DB.inventory.length) return toast('❌ ' + t('empNoData'), 'error');
  
  const now = new Date();
  const totalValue = DB.inventory.reduce((s,i) => s + (i.quantity * i.unit_price), 0);
  
  openGenericReportPDF(
    `របាយការណ៍ស្តុកប្រចាំខែ ${now.getMonth()+1}/${now.getFullYear()}`,
    `Monthly Inventory Report (${now.getMonth()+1}/${now.getFullYear()})`,
    [
      { label: t('invTotalItems'), value: DB.inventory.length, color: '#1e40af' },
      { label: t('invValue'), value: '$' + totalValue.toLocaleString(), color: '#16a34a' }
    ],
    [[t('code'), t('name'), t('invQty'), t('invPrice'), t('totalValue')]],
    DB.inventory.map(i => [
      i.code, locName(i), i.quantity,
      '$' + Number(i.unit_price || 0).toFixed(2),
      '$' + (i.quantity * Number(i.unit_price || 0)).toFixed(2)
    ])
  );
}

// =====================================================
// ✅ GENERIC REPORT PDF (Reusable)
// =====================================================
function openGenericReportPDF(title, titleEn, stats, headers, rows) {
  const printWindow = window.open('', '_blank');
  if (!printWindow) {
    toast(currentLang === 'km' ? '❌ Browser បិទ Popup' : '❌ Popup blocked by browser', 'error');
    return;
  }

  const headerCols = (headers && headers[0]) ? headers[0] : [];
  const colCount = headerCols.length || 1;
  const statList = Array.isArray(stats) ? stats : [];
  const statCols = Math.max(1, Math.min(statList.length || 1, 4));

  const tableFontSize = colCount >= 14 ? '8.5px' : colCount >= 10 ? '9.5px' : '10.5px';
  const thFontSize = colCount >= 14 ? '8px' : colCount >= 10 ? '8.5px' : '9.5px';
  const cellPad = colCount >= 14 ? '4px 3.5px' : colCount >= 10 ? '5px 5px' : '6px 7px';

  const getCellClass = (raw) => {
    const s = String(raw ?? '').trim();
    if (!s || s === '-') return 'cell-nowrap';
    if (/^[-+]?\$?\d[\d,]*(\.\d+)?%?$/.test(s)) return s.includes('$') ? 'cell-money' : 'cell-nowrap';
    if (/^\d{4}-\d{2}-\d{2}/.test(s) || /^\d{1,2}\/\d{4}$/.test(s)) return 'cell-nowrap';
    if (/^[A-Za-z0-9]{1,8}[-_]\d+/.test(s) || /^\d+-\d+/.test(s) || /^[A-Za-z]{1,5}\d{1,6}$/.test(s) || /^[+0-9][0-9\s\-/]{5,20}$/.test(s)) return 'cell-nowrap';
    if (/^\d+\s*(ឆ្នាំ|ខែ|ថ្ងៃ|days?|months?|years?)(\s+\d+\s*(ឆ្នាំ|ខែ|ថ្ងៃ|days?|months?|years?))?$/i.test(s)) return 'cell-nowrap';
    if (/^(active|probation|inactive|resigned|terminated|pending|approved|rejected|settled|deducting|cancelled|read|unread|មាន|គ្មាន|មិនទាន់|ផ្ទាល់|ស្វ័យប្រវត្តិ|អនុម័ត|រង់ចាំ)$/i.test(s)) return 'cell-nowrap';
    if (s.length >= 6 || /\s/.test(s)) return 'cell-left';
    return 'cell-nowrap';
  };

  const html = `
    <!DOCTYPE html>
    <html lang="${currentLang}">
    <head>
      <meta charset="UTF-8">
      <title>${escapeHtml(titleEn)}</title>
      <link href="https://fonts.googleapis.com/css2?family=Moul&family=Siemreap&display=swap" rel="stylesheet">
      <style>
        @page { size: A4 landscape; margin: 8mm; }
        * { box-sizing: border-box; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
        html, body {
          width: 100%;
          margin: 0;
          padding: 14px 16px;
          background: #ffffff;
          color: #1e293b;
          font-family: 'Siemreap', sans-serif;
          font-size: 11px;
          line-height: 1.45;
        }
        .header {
          display: flex;
          justify-content: space-between;
          align-items: flex-start;
          margin-bottom: 12px;
          padding-bottom: 10px;
          border-bottom: 2px solid #1e40af;
          min-height: 86px;
        }
        .header-left {
          display: flex;
          flex-direction: column;
          align-items: center;
          text-align: center;
          width: 240px;
        }
        .logo-box {
          width: 64px;
          height: 64px;
          display: flex;
          align-items: center;
          justify-content: center;
          margin-bottom: 5px;
        }
        .logo-box img { width: 100%; height: 100%; object-fit: contain; }
        .company-info { text-align: center; width: 100%; }
        .company-name-kh {
          font-family: 'Moul', serif;
          font-size: 11.5px;
          color: #1e40af;
          margin: 0;
          line-height: 1.5;
          white-space: nowrap;
        }
        .company-name-en {
          font-family: 'Moul', serif;
          font-size: 9.5px;
          color: #1e40af;
          margin: 3px 0 0;
          white-space: nowrap;
        }
        .header-right {
          text-align: center;
          font-family: 'Moul', serif;
          font-size: 12px;
          line-height: 1.8;
          color: #1e40af;
          padding-top: 6px;
        }
        .title {
          font-family: 'Moul', serif;
          font-size: 16px;
          margin: 10px 0 3px;
          text-align: center;
          color: #1e40af;
        }
        .subtitle {
          font-family: 'Moul', serif;
          font-size: 11px;
          margin: 0 0 12px;
          text-align: center;
          color: #475569;
        }
        .stats-grid {
          display: grid;
          grid-template-columns: repeat(${statCols}, 1fr);
          gap: 10px;
          margin-bottom: 14px;
        }
        .stat-card {
          background: #f8fafc;
          border: 1px solid #cbd5e1;
          border-radius: 6px;
          padding: 8px 10px;
          text-align: center;
        }
        .stat-value {
          font-family: 'Moul', serif;
          font-size: 18px;
          line-height: 1.3;
        }
        .stat-label {
          font-family: 'Siemreap', sans-serif;
          font-size: 10px;
          color: #64748b;
          margin-top: 2px;
        }
        table {
          width: 100%;
          max-width: 100%;
          border-collapse: collapse;
          table-layout: auto;
          font-family: 'Siemreap', sans-serif;
          font-size: ${tableFontSize};
        }
        thead { display: table-header-group; }
        tbody tr { break-inside: avoid; page-break-inside: avoid; }
        tbody tr:nth-child(even) { background: #f8fafc; }
        th, td {
          border: 1px solid #334155;
          padding: ${cellPad};
          text-align: center;
          vertical-align: middle;
        }
        th {
          background: #1e40af;
          color: #ffffff;
          font-family: 'Moul', serif;
          font-size: ${thFontSize};
          font-weight: 400;
          line-height: 1.4;
          white-space: normal;
          overflow-wrap: break-word;
        }
        td.cell-nowrap { white-space: nowrap; }
        td.cell-left { text-align: left; white-space: normal; overflow-wrap: break-word; }
        td.cell-money { text-align: right; white-space: nowrap; font-variant-numeric: tabular-nums; }
        .footer {
          margin-top: 22px;
          display: flex;
          justify-content: space-around;
          font-family: 'Siemreap', sans-serif;
          font-size: 11px;
        }
        .signature-box { text-align: center; width: 200px; }
        .signature-line { border-top: 1px solid #334155; margin-top: 48px; padding-top: 5px; }
        .footer-note {
          text-align: center;
          margin-top: 16px;
          font-family: 'Siemreap', sans-serif;
          font-size: 9px;
          color: #94a3b8;
        }
        .no-print {
          text-align: center;
          margin-top: 22px;
          padding-top: 14px;
          border-top: 1px dashed #cbd5e1;
        }
        .btn-print {
          padding: 10px 26px;
          font-size: 13px;
          cursor: pointer;
          background: #1e40af;
          color: #ffffff;
          border: none;
          border-radius: 8px;
          font-family: 'Siemreap', sans-serif;
          margin: 0 5px;
        }
        .btn-close {
          padding: 10px 26px;
          font-size: 13px;
          cursor: pointer;
          background: #64748b;
          color: #ffffff;
          border: none;
          border-radius: 8px;
          font-family: 'Siemreap', sans-serif;
          margin: 0 5px;
        }
        @media screen {
          thead th { position: sticky; top: 0; z-index: 2; }
        }
        @media print {
          html, body {
            width: 100% !important;
            margin: 0 !important;
            padding: 0 !important;
            background: #ffffff !important;
          }
          table { width: 100% !important; }
          thead { display: table-header-group; }
          tr, .stats-grid, .footer { break-inside: avoid; page-break-inside: avoid; }
          .no-print { display: none !important; }
        }
      </style>
    </head>
    <body>
      <div class="header">
        <div class="header-left">
          <div class="logo-box">${DB.settings.companyLogo ? `<img src="${DB.settings.companyLogo}">` : ''}</div>
          <div class="company-info">
            <div class="company-name-kh">${escapeHtml(DB.settings.companyName || 'ក្រុមហ៊ុន សុកន ត្រេនស្ព័ត ឯ.ក')}</div>
            <div class="company-name-en">${escapeHtml(DB.settings.companyNameEn || 'SOKAN TRANSPORT PTE., LTD.')}</div>
          </div>
        </div>
        <div class="header-right">
          <div>ព្រះរាជាណាចក្រកម្ពុជា</div>
          <div>ជាតិ សាសនា ព្រះមហាក្សត្រ</div>
        </div>
      </div>
      
      <div class="title">${escapeHtml(currentLang === 'km' ? title : titleEn)}</div>
      <div class="subtitle">${escapeHtml(currentLang === 'km' ? titleEn : title)}</div>
      
      ${statList.length ? `
      <div class="stats-grid">
        ${statList.map(s => `
          <div class="stat-card">
            <div class="stat-value" style="color: ${s.color || '#1e40af'};">${escapeHtml(String(s.value))}</div>
            <div class="stat-label">${escapeHtml(String(s.label))}</div>
          </div>
        `).join('')}
      </div>` : ''}
      
      <table>
        <thead>
          <tr>${headerCols.map(h => `<th>${escapeHtml(String(h))}</th>`).join('')}</tr>
        </thead>
        <tbody>
          ${rows.length ? rows.map(row => `
            <tr>${row.map(cell => `<td class="${getCellClass(cell)}">${escapeHtml(String(cell ?? ''))}</td>`).join('')}</tr>
          `).join('') : `<tr><td colspan="${colCount}" style="text-align: center; padding: 20px; color: #94a3b8;">${escapeHtml(t('empNoData'))}</td></tr>`}
        </tbody>
      </table>
      
      <div class="footer">
        <div class="signature-box">
          <div>${currentLang === 'km' ? 'ហត្ថលេខាអ្នករៀបចំ' : 'Prepared By'}</div>
          <div class="signature-line"></div>
        </div>
        <div class="signature-box">
          <div>${currentLang === 'km' ? 'ហត្ថលេខានាយក' : 'Approved By'}</div>
          <div class="signature-line"></div>
        </div>
      </div>
      
      <div class="footer-note">
        ${currentLang === 'km' ? `បង្កើតនៅ ថ្ងៃទី ${new Date().getDate()} ខែ ${new Date().getMonth()+1} ឆ្នាំ ${new Date().getFullYear()}` : `Generated on ${formatCurrentDateText()}`}
      </div>
      
      <div class="no-print">
        <button onclick="window.print()" class="btn-print">🖨️ ${t('print')} / PDF</button>
        <button onclick="window.close()" class="btn-close">✖️ ${t('close')}</button>
      </div>
    </body>
    </html>
  `;

  printWindow.document.write(html);
  printWindow.document.close();
  toast(currentLang === 'km' ? '🖨️ ចុច Print ដើម្បី Save as PDF' : '🖨️ Click Print to Save as PDF');
}

function exportReport(type) {
  const { jsPDF } = window.jspdf;
  const doc = new jsPDF('l');
  let title = '', head = [], body = [];

  if (type === 'employees') {
    title = 'EMPLOYEES';
    head = [['ID', 'Code', 'Name', 'Gender', 'Dept', 'Phone', 'Salary', 'Status']];
    body = DB.employees.map(e => [e.employee_id || '', e.code, e.full_name, e.gender, getDeptName(e.department_id), e.phone, `$${e.base_salary}`, e.status]);
  } else if (type === 'attendance') {
    title = 'ATTENDANCE';
    head = [['Employee', 'Date', 'In', 'Out', 'Status']];
    body = DB.attendance.slice(0, 500).map(a => [getEmpName(a.employee_id), a.work_date, a.check_in || '-', a.check_out || '-', a.status]);
  } else if (type === 'leave') {
    title = 'LEAVE';
    head = [['Code', 'Employee', 'Type', 'Start', 'End', 'Days', 'Status']];
    body = DB.leaves.map(l => [l.code, getEmpName(l.employee_id), getLeaveType(l.leave_type_id), l.start_date, l.end_date, l.total_days, l.status]);
  } else if (type === 'payroll') {
    title = 'PAYROLL';
    head = [['#', 'ID', 'Name', 'Base', 'NSSF', 'Tax', 'Net']];
    body = DB.payrolls.map((p, idx) => {
      const e = DB.employees.find(x => x.id === p.employee_id);
      return [idx+1, e?.employee_id || '', e?.full_name || '', `$${p.base_salary.toFixed(2)}`, `-$${p.nssf_employee.toFixed(2)}`, `-$${p.tax_amount.toFixed(2)}`, `$${p.net_salary.toFixed(2)}`];
    });
  }

  doc.setFillColor(37, 99, 235);
  doc.rect(0, 0, 297, 20, 'F');
  doc.setTextColor(255,255,255);
  doc.setFontSize(16);
  doc.text(title, 148, 14, { align: 'center' });
  doc.autoTable({
    startY: 25, head, body, theme: 'grid',
    headStyles: { fillColor: [37, 99, 235] },
    styles: { fontSize: 8 }
  });
  doc.save(`${title}.pdf`);
  toast('📕 Downloaded');
}

// =====================================================
// AUDIT
// =====================================================
function renderAudit() {
  document.getElementById('pageContent').innerHTML = `
    <div class="card">
      <div class="flex justify-between items-center mb-4">
        <h3 class="font-bold">🔒 ${t('audit')}</h3>
        <button onclick="clearAudit()" class="btn btn-danger btn-sm">🗑️ ${t('auditClear')}</button>
      </div>
      <div class="overflow-x-auto max-h-[70vh]">
        <table class="w-full text-sm">
          <thead class="bg-slate-50 sticky top-0"><tr>
            <th class="text-left p-3">${t('date')}</th>
            <th class="text-left p-3">${t('auditUser')}</th>
            <th class="text-left p-3">${t('auditAction')}</th>
            <th class="text-left p-3">${t('auditModule')}</th>
            <th class="text-left p-3">${t('auditDetails')}</th>
          </tr></thead>
          <tbody>
            ${DB.auditLogs.slice().reverse().slice(0, 500).map(a => `
              <tr class="border-b table-row">
                <td class="p-3 text-xs whitespace-nowrap">${new Date(a.created_at).toLocaleString(getDateLocale())}</td>
                <td class="p-3 font-medium">${escapeHtml(getUserName(a.user_id) || 'System')}</td>
                <td class="p-3"><span class="badge badge-blue">${escapeHtml(a.action)}</span></td>
                <td class="p-3 text-xs">${escapeHtml(a.module || '-')}</td>
                <td class="p-3 text-xs text-slate-600">${escapeHtml(a.description || '-')}</td>
              </tr>
            `).join('') || `<tr><td colspan="5" class="text-center p-8 text-slate-400">${t('empNoData')}</td></tr>`}
          </tbody>
        </table>
      </div>
    </div>
  `;
}
function clearAudit() {
  if (!confirm(t('deleteConfirm'))) return;
  DB.auditLogs = [];
  logAudit(currentUser?.id, 'CLEAR_AUDIT', 'system', null, 'Cleared');
  saveDB(); renderAudit(); toast('🗑️ ' + t('deletedMsg'));
}

// =====================================================
// SETTINGS
// =====================================================
function renderSettings() {
  document.getElementById('pageContent').innerHTML = `
    <div class="grid grid-cols-1 lg:grid-cols-2 gap-6">
      <div class="card">
        <h3 class="font-bold mb-4">🏢 ${t('setCompanyInfo')}</h3>
        <div class="flex items-center gap-4 mb-4 p-4 bg-slate-50 rounded-lg">
          <div class="logo-upload" onclick="document.getElementById('logoInput').click()">
            ${DB.settings.companyLogo 
              ? `<img src="${DB.settings.companyLogo}" class="w-full h-full object-cover">`
              : `<div class="text-center text-slate-400"><div class="text-3xl">🏢</div><div class="text-xs mt-1">${t('setUploadLogo')}</div></div>`}
          </div>
          <input type="file" id="logoInput" accept="image/*" class="hidden" onchange="uploadCompanyLogo(this)">
          <div class="flex-1">
            <p class="font-medium">${t('setCompanyLogo')}</p>
            <p class="text-xs text-slate-500 mt-1">${t('setLogoFormat')}</p>
          </div>
        </div>
        <div class="space-y-3 text-sm">
          <div><label class="text-xs text-slate-500">${t('setCompanyName')}</label><input id="set_companyName" class="input" value="${escapeHtml(DB.settings.companyName || '')}"></div>
          <div><label class="text-xs text-slate-500">${t('setCompanyNameEn')}</label><input id="set_companyNameEn" class="input" value="${escapeHtml(DB.settings.companyNameEn || '')}"></div>
          <button onclick="saveCompanyInfo()" class="btn btn-primary w-full">💾 ${t('save')}</button>
        </div>
      </div>

      <div class="card">
        <div class="flex justify-between items-center mb-4">
          <h3 class="font-bold">👥 ${t('setUsersManagement')}</h3>
          <button onclick="openUserModal()" class="btn btn-primary btn-sm">${t('setAddUser')}</button>
        </div>
        <div class="space-y-2">
          ${DB.users.map(u => `
            <div class="flex items-center gap-3 p-3 bg-slate-50 rounded-lg">
              <div class="w-10 h-10 bg-blue-500 text-white rounded-full flex items-center justify-center font-bold">${escapeHtml((u.name || 'U').charAt(0))}</div>
              <div class="flex-1">
                <div class="font-medium text-sm">${escapeHtml(u.name)}</div>
                <div class="text-xs text-slate-500">${escapeHtml(u.username)} · ${escapeHtml(getRoleLabel(u.role))}</div>
              </div>
              <button onclick="openChangePasswordModal(${u.id})" class="text-blue-600 hover:bg-blue-50 px-2 py-1 rounded text-xs" title="${t('setChangePassword')}">🔑</button>
              ${u.id !== 1 ? `<button onclick="deleteUser(${u.id})" class="text-red-600 hover:bg-red-50 px-2 py-1 rounded text-xs" title="${t('delete')}">🗑️</button>` : `<span class="badge badge-gray text-xs">${t('setProtected')}</span>`}
            </div>
          `).join('')}
        </div>
      </div>

      <div class="card">
        <h3 class="font-bold mb-4">💾 ${t('setBackupRestore')}</h3>
        <button onclick="exportBackup()" class="btn btn-success w-full mb-2">📥 ${t('setExportBackup')}</button>
        <label class="block mb-2">
          <input type="file" accept=".json" onchange="importBackup(event)" class="hidden">
          <span class="btn btn-primary w-full block text-center cursor-pointer">📤 ${t('setImportBackup')}</span>
        </label>
        <button onclick="resetDB()" class="btn btn-danger w-full">🔄 ${t('setResetAll')}</button>
      </div>

      <div class="card">
        <h3 class="font-bold mb-1">🔐 ${currentLang === 'km' ? 'ការកំណត់ 2FA (EmailJS) & Cloudinary' : '2FA (EmailJS) & Cloudinary Config'}</h3>
        <p class="text-xs text-slate-500 mb-4">${currentLang === 'km' ? 'អ្នកអាចកែអ៊ីមែលទទួល OTP និងលេខកូដ EmailJS/Cloudinary នៅទីនេះដោយមិនបាច់កែកូដផ្ទាល់ឡើយ។' : 'Configure OTP recipient email, EmailJS keys, and Cloudinary preset directly here.'}</p>
        <div class="space-y-3 text-sm">
          <label class="flex items-center gap-2 p-2.5 rounded-lg bg-slate-50 border cursor-pointer">
            <input id="cfg_2fa_enabled" type="checkbox" ${DB.settings.twoFactorEnabled !== false ? 'checked' : ''}>
            <span class="font-semibold text-xs">${currentLang === 'km' ? 'បើកដំណើរការផ្ទៀងផ្ទាត់ 2FA តាម Gmail ពេល Login' : 'Require Gmail OTP (2FA) on Login'}</span>
          </label>
          <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div><label class="text-xs text-slate-500">Gmail ទទួល OTP</label><input id="cfg_2fa_email" class="input" value="${escapeHtml(DB.settings.twoFactorEmail || DEFAULT_2FA_EMAIL)}"></div>
            <div><label class="text-xs text-slate-500">EmailJS Public Key</label><input id="cfg_ejs_pub" class="input font-mono text-xs" value="${escapeHtml(DB.settings.emailjsPublicKey || EMAILJS_PUBLIC_KEY)}"></div>
            <div><label class="text-xs text-slate-500">EmailJS Service ID</label><input id="cfg_ejs_srv" class="input font-mono text-xs" value="${escapeHtml(DB.settings.emailjsServiceId || EMAILJS_SERVICE_ID)}"></div>
            <div><label class="text-xs text-slate-500">EmailJS Template ID</label><input id="cfg_ejs_tpl" class="input font-mono text-xs" value="${escapeHtml(DB.settings.emailjsTemplateId || EMAILJS_TEMPLATE_ID)}"></div>
            <div><label class="text-xs text-slate-500">Cloudinary Cloud Name</label><input id="cfg_cld_name" class="input font-mono text-xs" value="${escapeHtml(DB.settings.cloudinaryCloudName || CLOUDINARY_CLOUD_NAME)}"></div>
            <div><label class="text-xs text-slate-500">Cloudinary Upload Preset</label><input id="cfg_cld_preset" class="input font-mono text-xs" value="${escapeHtml(DB.settings.cloudinaryUploadPreset || CLOUDINARY_UPLOAD_PRESET)}"></div>
          </div>
          <button onclick="saveIntegrationSettings()" class="btn btn-primary w-full">💾 ${currentLang === 'km' ? 'រក្សាទុកការកំណត់សុវត្ថិភាព' : 'Save Security & Upload Config'}</button>
        </div>
      </div>
    </div>
  `;
}

function saveIntegrationSettings() {
  DB.settings.twoFactorEnabled = !!document.getElementById('cfg_2fa_enabled')?.checked;
  DB.settings.twoFactorEmail = document.getElementById('cfg_2fa_email')?.value.trim() || DEFAULT_2FA_EMAIL;
  DB.settings.emailjsPublicKey = document.getElementById('cfg_ejs_pub')?.value.trim() || EMAILJS_PUBLIC_KEY;
  DB.settings.emailjsServiceId = document.getElementById('cfg_ejs_srv')?.value.trim() || EMAILJS_SERVICE_ID;
  DB.settings.emailjsTemplateId = document.getElementById('cfg_ejs_tpl')?.value.trim() || EMAILJS_TEMPLATE_ID;
  DB.settings.cloudinaryCloudName = document.getElementById('cfg_cld_name')?.value.trim() || CLOUDINARY_CLOUD_NAME;
  DB.settings.cloudinaryUploadPreset = document.getElementById('cfg_cld_preset')?.value.trim() || CLOUDINARY_UPLOAD_PRESET;
  saveDB();
  toast('✅ ' + t('savedMsg'));
}

function saveCompanyInfo() {
  DB.settings.companyName = document.getElementById('set_companyName').value.trim();
  const enEl = document.getElementById('set_companyNameEn');
  if (enEl) DB.settings.companyNameEn = enEl.value.trim();
  saveDB();
  toast('✅ ' + t('savedMsg'));
}

function openUserModal() {
  document.getElementById('modalContainer').classList.add('modal-md');
  document.getElementById('modalTitle').textContent = `➕ ${t('setAddUser').replace(/^\+\s*/, '')}`;
  document.getElementById('modalBody').innerHTML = `
    <div class="space-y-3">
      <div><label class="text-sm font-medium">${t('loginUserLabel')} <span class="text-red-500">*</span></label><input id="u_username" class="input"></div>
      <div><label class="text-sm font-medium">${t('name')} <span class="text-red-500">*</span></label><input id="u_name" class="input"></div>
      <div><label class="text-sm font-medium">${t('email')}</label><input id="u_email" type="email" class="input"></div>
      <div><label class="text-sm font-medium">${t('loginPassLabel')} <span class="text-red-500">*</span></label><input id="u_password" type="password" class="input"></div>
      <div><label class="text-sm font-medium">${currentLang === 'km' ? 'តួនាទី (Role)' : 'Role'}</label>
        <select id="u_role" class="input">
          <option value="super_admin">${escapeHtml(getRoleLabel('super_admin'))}</option>
          <option value="hr_manager">${escapeHtml(getRoleLabel('hr_manager'))}</option>
          <option value="accountant">${escapeHtml(getRoleLabel('accountant'))}</option>
          <option value="leader">${escapeHtml(getRoleLabel('leader'))}</option>
          <option value="staff">${escapeHtml(getRoleLabel('staff'))}</option>
        </select>
      </div>
    </div>
    <div class="flex justify-end gap-2 mt-6 pt-4 border-t">
      <button onclick="closeModal()" class="btn btn-secondary">${t('cancel')}</button>
      <button onclick="saveUser()" class="btn btn-primary">💾 ${t('save')}</button>
    </div>
  `;
  openModal();
}
 // =====================================================
// CHANGE PASSWORD
// =====================================================
function openChangePasswordModal(userId) {
  const user = DB.users.find(u => u.id === userId);
  if (!user) return;
  const km = currentLang === 'km';
  
  document.getElementById('modalContainer').classList.add('modal-md');
  document.getElementById('modalContainer').classList.remove('modal-xl', 'modal-lg');
  document.getElementById('modalTitle').textContent = `🔑 ${t('setChangePassword')} - ${user.name}`;
  
  document.getElementById('modalBody').innerHTML = `
    <div class="space-y-4">
      <div class="p-3 bg-blue-50 border border-blue-200 rounded-lg text-sm">
        <div class="font-medium text-blue-700">👤 ${escapeHtml(user.name)}</div>
        <div class="text-xs text-blue-600">@${escapeHtml(user.username)} · ${escapeHtml(getRoleLabel(user.role))}</div>
      </div>
      
      <div>
        <label class="text-sm font-medium">${km ? 'ពាក្យសម្ងាត់ចាស់' : 'Current Password'} <span class="text-red-500">*</span></label>
        <input id="pwd_old" type="password" class="input" placeholder="${km ? 'បញ្ចូលពាក្យសម្ងាត់ចាស់...' : 'Enter current password...'}">
        <p id="pwd_old_error" class="text-xs text-red-600 mt-1 hidden">❌ ${km ? 'ពាក្យសម្ងាត់ចាស់មិនត្រឹមត្រូវ' : 'Incorrect current password'}</p>
      </div>
      
      <div>
        <label class="text-sm font-medium">${km ? 'ពាក្យសម្ងាត់ថ្មី' : 'New Password'} <span class="text-red-500">*</span></label>
        <input id="pwd_new" type="password" class="input" placeholder="${km ? 'យ៉ាងតិច 6 តួអក្សរ...' : 'Minimum 6 characters...'}" oninput="checkPasswordStrength()">
        <div class="mt-2">
          <div class="flex gap-1 h-1.5">
            <div id="strength_bar_1" class="flex-1 bg-slate-200 rounded"></div>
            <div id="strength_bar_2" class="flex-1 bg-slate-200 rounded"></div>
            <div id="strength_bar_3" class="flex-1 bg-slate-200 rounded"></div>
            <div id="strength_bar_4" class="flex-1 bg-slate-200 rounded"></div>
          </div>
          <p id="strength_text" class="text-xs text-slate-500 mt-1">${km ? 'កម្រិតសុវត្ថិភាព' : 'Password Strength'}</p>
        </div>
      </div>
      
      <div>
        <label class="text-sm font-medium">${km ? 'បញ្ជាក់ពាក្យសម្ងាត់ថ្មី' : 'Confirm New Password'} <span class="text-red-500">*</span></label>
        <input id="pwd_confirm" type="password" class="input" placeholder="${km ? 'បញ្ចូលម្តងទៀត...' : 'Re-enter new password...'}">
        <p id="pwd_match_error" class="text-xs text-red-600 mt-1 hidden">❌ ${km ? 'ពាក្យសម្ងាត់មិនត្រូវគ្នា' : 'Passwords do not match'}</p>
      </div>
      
      <div class="p-3 bg-amber-50 border border-amber-200 rounded-lg text-xs text-amber-700">
        <p class="font-semibold mb-1">💡 ${km ? 'ដំបូន្មានពាក្យសម្ងាត់ខ្លាំង៖' : 'Strong Password Tips:'}</p>
        <ul class="list-disc list-inside space-y-0.5">
          <li>${km ? 'យ៉ាងតិច 8 តួអក្សរ' : 'At least 8 characters'}</li>
          <li>${km ? 'មានអក្សរធំ និងអក្សរតូច (A-Z, a-z)' : 'Uppercase & lowercase letters (A-Z, a-z)'}</li>
          <li>${km ? 'មានលេខ (0-9)' : 'Numbers (0-9)'}</li>
          <li>${km ? 'មានសញ្ញាពិសេស (!@#$%^&*)' : 'Special characters (!@#$%^&*)'}</li>
        </ul>
      </div>
    </div>
    
    <div class="flex justify-end gap-2 mt-6 pt-4 border-t">
      <button onclick="closeModal()" class="btn btn-secondary">${t('cancel')}</button>
      <button onclick="saveNewPassword(${userId})" class="btn btn-primary">💾 ${t('setChangePassword')}</button>
    </div>
  `;
  openModal();
  setTimeout(() => document.getElementById('pwd_old')?.focus(), 100);
}

function checkPasswordStrength() {
  const pwd = document.getElementById('pwd_new').value;
  const km = currentLang === 'km';
  let strength = 0;
  if (pwd.length >= 6) strength++;
  if (pwd.length >= 10) strength++;
  if (/[A-Z]/.test(pwd) && /[a-z]/.test(pwd)) strength++;
  if (/[0-9]/.test(pwd) && /[^A-Za-z0-9]/.test(pwd)) strength++;
  
  const colors = ['bg-red-500', 'bg-orange-500', 'bg-yellow-500', 'bg-green-500'];
  const labels = km ? ['ខ្សោយខ្លាំង', 'ខ្សោយ', 'មធ្យម', 'ខ្លាំង'] : ['Very Weak', 'Weak', 'Medium', 'Strong'];
  const textColors = ['text-red-600', 'text-orange-600', 'text-yellow-600', 'text-green-600'];
  
  for (let i = 1; i <= 4; i++) {
    const bar = document.getElementById(`strength_bar_${i}`);
    if (!bar) continue;
    bar.className = `flex-1 rounded ${i <= strength ? colors[strength - 1] : 'bg-slate-200'}`;
  }
  
  const text = document.getElementById('strength_text');
  if (text) {
    if (pwd.length === 0) {
      text.textContent = km ? 'កម្រិតសុវត្ថិភាព' : 'Password Strength';
      text.className = 'text-xs text-slate-500 mt-1';
    } else {
      text.textContent = (km ? 'កម្រិត: ' : 'Strength: ') + (labels[strength - 1] || labels[0]);
      text.className = `text-xs ${textColors[strength - 1] || textColors[0]} mt-1 font-medium`;
    }
  }
}

function saveNewPassword(userId) {
  const oldPwd = document.getElementById('pwd_old').value;
  const newPwd = document.getElementById('pwd_new').value;
  const confirmPwd = document.getElementById('pwd_confirm').value;
  const km = currentLang === 'km';
  
  document.getElementById('pwd_old_error').classList.add('hidden');
  document.getElementById('pwd_match_error').classList.add('hidden');
  
  if (!oldPwd || !newPwd || !confirmPwd) return toast('❌ ' + t('fillRequired'), 'error');
  
  const user = DB.users.find(u => u.id === userId);
  if (!user) return toast('❌ ' + t('empNoData'), 'error');
  
  if (!verifyPassword(oldPwd, user.password)) {
    document.getElementById('pwd_old_error').classList.remove('hidden');
    return toast('❌ ' + (km ? 'ពាក្យសម្ងាត់ចាស់មិនត្រឹមត្រូវ' : 'Incorrect current password'), 'error');
  }
  
  if (newPwd.length < 6) return toast('❌ ' + (km ? 'ពាក្យសម្ងាត់ថ្មីត្រូវមានយ៉ាងតិច 6 តួអក្សរ' : 'New password must be at least 6 characters'), 'error');
  if (newPwd !== confirmPwd) {
    document.getElementById('pwd_match_error').classList.remove('hidden');
    return toast('❌ ' + (km ? 'ពាក្យសម្ងាត់មិនត្រូវគ្នា' : 'Passwords do not match'), 'error');
  }
  if (oldPwd === newPwd) return toast('❌ ' + (km ? 'ពាក្យសម្ងាត់ថ្មីត្រូវខុសពីចាស់' : 'New password must differ from current password'), 'error');
  
  user.password = hashPassword(newPwd);
  logAudit(currentUser?.id, 'CHANGE_PASSWORD', 'auth', userId, `Changed password for ${user.username}`);
  saveDB();
  
  closeModal();
  renderSettings();
  toast('✅ ' + t('updatedMsg'));
}

function saveUser() {
  const username = document.getElementById('u_username').value.trim();
  const name = document.getElementById('u_name').value.trim();
  const email = document.getElementById('u_email').value.trim();
  const password = document.getElementById('u_password').value;
  const role = document.getElementById('u_role').value;
  if (!username || !name || !password) return toast('❌ ' + t('fillRequired'), 'error');

  DB.users.push({ id: Date.now(), username, name, email, password: hashPassword(password), role });
  saveDB(); closeModal(); renderSettings(); toast('✅ ' + t('addedMsg'));
}

function deleteUser(id) {
  if (id === 1) return toast('❌ ' + t('noPermission'), 'error');
  if (!confirm(t('deleteConfirm'))) return;
  DB.users = DB.users.filter(u => u.id !== id);
  saveDB(); renderSettings(); toast('🗑️ ' + t('deletedMsg'));
}

function exportBackup() {
  const data = JSON.stringify(DB, null, 2);
  const blob = new Blob([data], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `hr_backup_${new Date().toISOString().split('T')[0]}.json`;
  a.click();
  toast('📥 ' + t('download'));
}

function importBackup(e) {
  const file = e.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = (ev) => {
    try {
      const data = JSON.parse(ev.target.result);
      if (!data.employees) throw new Error('Invalid');
      if (!confirm(currentLang === 'km' ? 'តើអ្នកប្រាកដជាចង់ស្តារទិន្នន័យ Backup នេះមែនទេ?' : 'Restore this backup? Current data will be replaced.')) return;
      Object.assign(DB, data);
      if (typeof syncMasterCatalogs === 'function') syncMasterCatalogs();
      saveDB(); applyCompanyLogo();
      toast('✅ ' + t('savedMsg'));
      showPage('dashboard');
    } catch (err) { toast(currentLang === 'km' ? '❌ ឯកសារ Backup មិនត្រឹមត្រូវ' : '❌ Invalid backup file', 'error'); }
  };
  reader.readAsText(file);
}

function resetDB() {
  if (!confirm(currentLang === 'km' ? '⚠️ លុបទិន្នន័យទាំងអស់មែនទេ?' : '⚠️ Delete ALL data?')) return;
  if (!confirm(currentLang === 'km' ? '⚠️ បញ្ជាក់ជាចុងក្រោយ! ទិន្នន័យទាំងអស់នឹងត្រូវបាត់បង់' : '⚠️ Final confirmation! All data will be reset.')) return;
  localStorage.removeItem(STORAGE_KEY);
  sessionStorage.removeItem(SESSION_KEY);
  sessionStorage.removeItem(ACTIVITY_KEY);
  location.reload();
}
// =====================================================
// PERMISSIONS - ពិនិត្យសិទ្ធិអ្នកប្រើ
// =====================================================
function canEdit() {
  if (!currentUser) return false;
  // Super Admin, HR Manager អាចកែបាន
  return currentUser.role === 'super_admin' || currentUser.role === 'hr_manager';
}

function canDelete() {
  if (!currentUser) return false;
  // តែ Super Admin ទេដែលលុបបាន
  return currentUser.role === 'super_admin';
}

function canCreate() {
  if (!currentUser) return false;
  return currentUser.role === 'super_admin' || 
         currentUser.role === 'hr_manager' || 
         currentUser.role === 'accountant' ||
         currentUser.role === 'leader';
}

function canView() {
  return !!currentUser;
}
// =====================================================
// UTILITIES
// =====================================================
function logAudit(userId, action, module, refId, description) {
  DB.auditLogs.push({ id: DB.nextId.audit++, user_id: userId, action, module, reference_id: refId, description, created_at: new Date().toISOString() });
  if (DB.auditLogs.length > 5000) DB.auditLogs = DB.auditLogs.slice(-5000);
}

function getUserName(id) { return DB.users.find(u => u.id === id)?.name; }
function getEmpName(id) { return DB.employees.find(e => e.id === id)?.full_name || 'N/A'; }
function getDeptName(id) { return locName(DB.departments.find(d => d.id === id)); }
function getPosName(id) { return locTitle(DB.positions.find(p => p.id === id)); }
function getGradeName(id) { return DB.jobGrades.find(g => g.id === id)?.code || '-'; }
function getLeaveType(id) { return locName(DB.leaveTypes.find(lt => lt.id === id)); }
function getSupName(id) { return locName(DB.suppliers.find(s => s.id === id)); }

function statusBadge(status) {
  const m = {
    active: 'badge-green', present: 'badge-green', approved: 'badge-green', paid: 'badge-green', received: 'badge-green', normal: 'badge-green',
    probation: 'badge-yellow', pending: 'badge-yellow', late: 'badge-yellow', partial_received: 'badge-yellow', low: 'badge-yellow', reserved: 'badge-yellow',
    on_leave: 'badge-blue', in_use: 'badge-blue', in_stock: 'badge-blue', ordered: 'badge-blue', in_transfer: 'badge-blue',
    absent: 'badge-red', rejected: 'badge-red', terminated: 'badge-red', maintenance: 'badge-red', under_repair: 'badge-red', damaged: 'badge-red', cancelled: 'badge-red', lost: 'badge-red', expired: 'badge-red', out: 'badge-red',
    resigned: 'badge-gray', inactive: 'badge-gray', draft: 'badge-gray', retired: 'badge-gray', disposed: 'badge-gray'
  };
  const labelKeys = {
    active: 'stActive', inactive: 'stInactive', probation: 'stProbation', on_leave: 'stOnLeave',
    pending: 'stPending', approved: 'stApproved', rejected: 'stRejected',
    present: 'stPresent', late: 'stLate', absent: 'stAbsent', paid: 'stPaid',
    draft: 'stDraft', ordered: 'stOrdered', partial_received: 'stPartialReceived', received: 'stReceived',
    in_stock: 'stInStock', in_use: 'stInUse', in_transfer: 'stInTransfer',
    maintenance: 'stMaintenance', under_repair: 'stMaintenance', reserved: 'stReserved',
    retired: 'stRetired', lost: 'stLost', damaged: 'stDamaged', disposed: 'stDisposed',
    terminated: 'stTerminated', resigned: 'stResigned', cancelled: 'stCancelled', expired: 'stExpired',
    normal: 'stNormal', low: 'stLow', out: 'stOut'
  };
  const key = labelKeys[status];
  const label = key ? t(key) : (status || '-');
  return `<span class="badge ${m[status] || 'badge-gray'}">${escapeHtml(label)}</span>`;
}

function timeAgo(date) {
  const s = Math.floor((Date.now() - new Date(date).getTime()) / 1000);
  if (s < 60) return t('justNow');
  if (s < 3600) return Math.floor(s/60) + t('minAgo');
  if (s < 86400) return Math.floor(s/3600) + t('hourAgo');
  return Math.floor(s/86400) + t('dayAgo');
}

function openModal() { 
  const m = document.getElementById('modal'); 
  m.classList.remove('hidden'); 
  m.classList.add('flex'); 
}

function closeModal() { 
  const m = document.getElementById('modal'); 
  m.classList.add('hidden'); 
  m.classList.remove('flex'); 
  // ✅ Reset modal size classes
  const c = document.getElementById('modalContainer');
  if (c) {
    c.classList.remove('modal-xl', 'modal-lg', 'modal-md');
    c.style.maxWidth = '900px';
  }
}
function showPage(page) {
  if (page === 'settings' && currentUser?.role !== 'super_admin') {
    toast('❌ ' + t('noPermission'), 'error');
    return;
  }
  const content = document.getElementById('pageContent');
  content.style.opacity = '0.5';

  if (page !== 'dashboard' && Object.keys(charts).length > 0) {
    Object.values(charts).forEach(c => { try { c?.destroy(); } catch(e) {} });
    charts = {};
  }

  document.querySelectorAll('.sidebar-link').forEach(el => el.classList.remove('active'));
  const link = document.querySelector(`[data-page="${page}"]`);
  if (link) link.classList.add('active');
  const metaEntry = PAGE_META[page];
  const [titleText, subText] = typeof metaEntry === 'function' ? metaEntry() : (metaEntry || [page, '']);
  document.getElementById('pageTitle').textContent = titleText;
  document.getElementById('pageSubtitle').textContent = subText;

  const renderers = {
    dashboard: renderDashboard, employees: renderEmployees, orgchart: renderOrgChart,
    organization: renderOrganization, positions: renderPositions,
    attendance: renderAttendance, leave: renderLeave, payroll: renderPayroll, budgets: renderBudgets,
    documents: renderDocuments, assets: renderAssets, assetDashboard: renderAssetDashboard,
    assetHistory: renderAssetHistory, assetIssues: renderAssetIssues, contracts: renderContracts,
    inventory: renderInventory, suppliers: renderSuppliers, purchase: renderPurchase,
    reports: renderReports, notifications: renderNotifications, audit: renderAudit, settings: renderSettings, vehicles: renderVehicles
  };

  try {
    if (renderers[page]) renderers[page]();
    content.style.opacity = '1';
  } catch(e) {
    console.error('Render error:', e);
    content.innerHTML = `<div class="card text-center py-12"><div class="text-4xl mb-3">❌</div><div class="text-red-600">${currentLang === 'km' ? 'មានបញ្ហា: ' : 'Error: '}${escapeHtml(e.message)}</div></div>`;
    content.style.opacity = '1';
  }

  if (window.innerWidth <= 768) {
    const sidebar = document.querySelector('aside');
    const overlay = document.getElementById('mobileOverlay');
    if (sidebar?.classList.contains('mobile-open')) {
      sidebar.classList.remove('mobile-open');
      overlay?.classList.remove('active');
      document.body.style.overflow = '';
    }
  }

  setTimeout(updateBadges, 50);
  window.dispatchEvent(new CustomEvent('hr-db-updated'));
}
function exportXLSX(data, filename) {
  const headers = data.length ? Object.keys(data[0]) : [];
  const lastCol = Math.max(headers.length - 1, 0);
  const wsData = [
    [DB.settings.companyName || 'ក្រុមហ៊ុន សុកន ត្រេនស្ព័ត ឯ.ក'],
    [DB.settings.companyNameEn || 'SOKAN TRANSPORT PTE., LTD.'],
    [String(filename || 'Report').replace(/_/g, ' ')],
    [],
    ...(headers.length ? [headers, ...data.map(row => headers.map(h => row[h] ?? ''))] : [])
  ];
  const ws = XLSX.utils.aoa_to_sheet(wsData);
  ws['!merges'] = [
    { s: { r: 0, c: 0 }, e: { r: 0, c: lastCol } },
    { s: { r: 1, c: 0 }, e: { r: 1, c: lastCol } },
    { s: { r: 2, c: 0 }, e: { r: 2, c: lastCol } }
  ];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Report');
  XLSX.writeFile(wb, `${filename}_${new Date().toISOString().split('T')[0]}.xlsx`);
  toast('📥 ' + t('download'));
}

// =====================================================
// BOOT
// =====================================================
document.addEventListener('DOMContentLoaded', () => {
  initDB();
  applyCompanyLogo();
  initDarkMode();
  initLanguage();
  const savedSession = sessionStorage.getItem(SESSION_KEY);
  const lastActivity = parseInt(sessionStorage.getItem(ACTIVITY_KEY) || 0);
  const elapsed = Date.now() - lastActivity;
  
  if (savedSession && elapsed < SESSION_TIMEOUT) {
    try {
      currentUser = JSON.parse(savedSession);
      document.getElementById('loginScreen').classList.add('hidden');
      document.getElementById('appScreen').classList.remove('hidden');
      document.getElementById('userName').textContent = currentUser.name;
      document.getElementById('userRole').textContent = getRoleLabel(currentUser.role);
      document.getElementById('userAvatar').textContent = currentUser.name.charAt(0);
      document.getElementById('currentDate').textContent = formatCurrentDateText();
      const settingsMenu = document.getElementById('menu-settings');
      if (settingsMenu && currentUser.role === 'super_admin') {
        settingsMenu.classList.remove('hidden');
      }
      applyStaticTranslations();
      updateBadges();
      showPage('dashboard');
      startSessionTimer();
    } catch(e) { 
      sessionStorage.removeItem(SESSION_KEY);
      sessionStorage.removeItem(ACTIVITY_KEY);
    }
  } else if (savedSession) {
    sessionStorage.removeItem(SESSION_KEY);
    sessionStorage.removeItem(ACTIVITY_KEY);
  }
  
  setInterval(() => { if (currentUser) saveDB(); }, 5 * 60 * 1000);
  window.addEventListener('beforeunload', () => { if (currentUser) saveDB(); });
  setInterval(() => { if (currentUser) updateBadges(); }, 30000);
});
// =====================================================
// ✅ MOBILE SIDEBAR TOGGLE
// =====================================================
function toggleMobileSidebar() {
  const sidebar = document.querySelector('aside');
  const overlay = document.getElementById('mobileOverlay');
  
  if (!sidebar || !overlay) {
    console.error('❌ Sidebar or Overlay not found!');
    return;
  }
  
  const isOpen = sidebar.classList.contains('mobile-open');
  
  if (isOpen) {
    sidebar.classList.remove('mobile-open');
    overlay.classList.remove('active');
    document.body.style.overflow = '';
  } else {
    sidebar.classList.add('mobile-open');
    overlay.classList.add('active');
    document.body.style.overflow = 'hidden';
  }
}


// ✅ បិទ Sidebar ពេលប្តូរទំហំអេក្រង់ធំជាង 768px
window.addEventListener('resize', () => {
  if (window.innerWidth > 768) {
    const sidebar = document.querySelector('aside');
    const overlay = document.getElementById('mobileOverlay');
    if (sidebar) sidebar.classList.remove('mobile-open');
    if (overlay) overlay.classList.remove('active');
    document.body.style.overflow = '';
  }
});

// =====================================================
// MODULE A: BUDGET MANAGEMENT & EXPENSE LEDGER
// =====================================================
const BUDGET_CATEGORIES = [
  { code: 'payroll', name_km: 'ប្រាក់បៀវត្សរ៍ និងអត្ថប្រយោជន៍', name_en: 'Payroll & Benefits', color: '#1d4ed8' },
  { code: 'assets', name_km: 'ការទិញសម្ភារៈ និងបច្ចេកវិទ្យា', name_en: 'Assets & Equipment', color: '#7c3aed' },
  { code: 'inventory', name_km: 'ស្តុកទំនិញ និងការបញ្ជាទិញ (PO)', name_en: 'Inventory & Purchasing', color: '#0891b2' },
  { code: 'fleet', name_km: 'ថែទាំ និងជួសជុលរថយន្ត', name_en: 'Fleet & Maintenance', color: '#ea580c' },
  { code: 'operations', name_km: 'ប្រតិបត្តិការទូទៅ', name_en: 'General Operations', color: '#059669' },
  { code: 'admin', name_km: 'រដ្ឋបាល និងឯកសារ', name_en: 'Administration & Office', color: '#64748b' }
];

function getBudgetCategoryLabel(code) {
  return getCatalogLabel(BUDGET_CATEGORIES, code, code || '-');
}

function getBudgetPeriodBounds(periodType, periodValue) {
  const val = String(periodValue || '');
  if (periodType === 'yearly') {
    const y = /^\d{4}$/.test(val) ? val : String(new Date().getFullYear());
    return { start: `${y}-01-01`, end: `${y}-12-31` };
  }
  if (periodType === 'quarterly') {
    const m = val.match(/^(\d{4})-Q([1-4])$/);
    const y = m ? m[1] : String(new Date().getFullYear());
    const q = m ? Number(m[2]) : Math.floor(new Date().getMonth() / 3) + 1;
    const sm = String((q - 1) * 3 + 1).padStart(2, '0');
    const emNum = q * 3;
    const lastDay = new Date(Number(y), emNum, 0).getDate();
    return { start: `${y}-${sm}-01`, end: `${y}-${String(emNum).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}` };
  }
  const ym = /^\d{4}-\d{2}$/.test(val) ? val : new Date().toISOString().slice(0, 7);
  const [yr, mo] = ym.split('-').map(Number);
  const lastDay = new Date(yr, mo, 0).getDate();
  return { start: `${yr}-${String(mo).padStart(2, '0')}-01`, end: `${yr}-${String(mo).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}` };
}

function dateInBounds(dateStr, bounds) {
  if (!dateStr) return false;
  const iso = String(dateStr).slice(0, 10);
  return /^\d{4}-\d{2}-\d{2}$/.test(iso) && iso >= bounds.start && iso <= bounds.end;
}

function computeBudgetActualBreakdown(plan) {
  const bounds = getBudgetPeriodBounds(plan.period_type || 'monthly', plan.period_value);
  const deptId = plan.department_id ? Number(plan.department_id) : null;
  let linkedAuto = 0;

  if (plan.category === 'payroll') {
    (DB.payrolls || []).forEach(p => {
      const pIso = `${p.period_year}-${String(p.period_month).padStart(2, '0')}-15`;
      if (!dateInBounds(pIso, bounds)) return;
      if (deptId) {
        const emp = DB.employees.find(e => e.id === p.employee_id);
        if (!emp || emp.department_id !== deptId) return;
      }
      linkedAuto += Number(p.net_salary || p.base_salary || 0);
    });
  } else if (plan.category === 'assets') {
    (DB.assets || []).forEach(a => {
      if (!dateInBounds(a.purchase_date || a.created_at, bounds)) return;
      if (deptId && a.current_holder_id) {
        const emp = DB.employees.find(e => e.id === a.current_holder_id);
        if (emp && emp.department_id !== deptId) return;
      }
      linkedAuto += Number(a.purchase_price || 0);
    });
  } else if (plan.category === 'inventory') {
    (DB.purchaseOrders || []).filter(p => p.status !== 'cancelled').forEach(p => {
      if (!dateInBounds(p.expected_date || p.created_at, bounds)) return;
      linkedAuto += Number(p.total || 0);
    });
  } else if (plan.category === 'fleet') {
    (DB.vehicles || []).forEach(v => {
      if (!dateInBounds(v.maintenance_date, bounds)) return;
      linkedAuto += Number(v.cost || 0);
    });
    (DB.assetMaintenance || []).forEach(m => {
      if (!dateInBounds(m.repair_date, bounds)) return;
      linkedAuto += Number(m.cost || 0);
    });
  }

  const manualExpenses = (DB.expenses || []).filter(x => {
    if (x.budget_id && Number(x.budget_id) === Number(plan.id)) return true;
    if (!x.budget_id && x.category === plan.category && dateInBounds(x.expense_date || x.created_at, bounds)) {
      if (deptId && x.department_id && Number(x.department_id) !== deptId) return false;
      return true;
    }
    return false;
  });
  const manualTotal = manualExpenses.reduce((s, x) => s + (Number(x.amount) || 0), 0);
  const spent = linkedAuto + manualTotal;
  const allocated = Number(plan.allocated_amount) || 0;
  const remaining = allocated - spent;
  const pct = allocated > 0 ? (spent / allocated) * 100 : 0;
  return { linkedAuto, manualTotal, spent, allocated, remaining, pct, bounds };
}

function computeOverallBudgetStats() {
  const active = (DB.budgets || []).filter(b => b.status !== 'archived');
  let totalAllocated = 0;
  let totalSpent = 0;
  active.forEach(b => {
    const s = computeBudgetActualBreakdown(b);
    totalAllocated += s.allocated;
    totalSpent += s.spent;
  });
  const remaining = totalAllocated - totalSpent;
  const pct = totalAllocated > 0 ? (totalSpent / totalAllocated) * 100 : 0;
  return { totalAllocated, totalSpent, remaining, pct, activeCount: active.length };
}

let budgetActiveTab = 'plans';
let budgetCatFilter = '';

function renderBudgets() {
  const km = currentLang === 'km';
  const overall = computeOverallBudgetStats();
  const plans = (DB.budgets || []).filter(b => !budgetCatFilter || b.category === budgetCatFilter);
  const expenses = (DB.expenses || []).filter(x => !budgetCatFilter || x.category === budgetCatFilter);

  document.getElementById('pageContent').innerHTML = `
    <div class="space-y-5">
      <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div class="kpi-modern">
          <div class="text-xs font-semibold text-slate-500">${km ? 'ថវិកាអនុញ្ញាតសរុប' : 'Total Allocated Budget'}</div>
          <div class="text-2xl font-bold font-mono-num text-blue-700 mt-1">$${overall.totalAllocated.toLocaleString(undefined,{minimumFractionDigits:2,maximumFractionDigits:2})}</div>
          <div class="text-xs text-slate-400 mt-1">${overall.activeCount} ${km ? 'ផែនការសកម្ម' : 'active plans'}</div>
        </div>
        <div class="kpi-modern">
          <div class="text-xs font-semibold text-slate-500">${km ? 'ចំណាយជាក់ស្ដែងសរុប' : 'Total Actual Spend'}</div>
          <div class="text-2xl font-bold font-mono-num text-amber-600 mt-1">$${overall.totalSpent.toLocaleString(undefined,{minimumFractionDigits:2,maximumFractionDigits:2})}</div>
          <div class="text-xs text-slate-400 mt-1">${km ? 'រួមបញ្ចូល Payroll, PO, Assets & ជួសជុល' : 'Auto-linked Payroll, PO, Assets & Fleet'}</div>
        </div>
        <div class="kpi-modern">
          <div class="text-xs font-semibold text-slate-500">${km ? 'ថវិកានៅសល់' : 'Remaining Budget'}</div>
          <div class="text-2xl font-bold font-mono-num ${overall.remaining < 0 ? 'text-red-600' : 'text-emerald-600'} mt-1">$${overall.remaining.toLocaleString(undefined,{minimumFractionDigits:2,maximumFractionDigits:2})}</div>
          <div class="text-xs text-slate-400 mt-1">${overall.remaining < 0 ? (km ? 'លើសថវិកាកំណត់' : 'Over budget') : (km ? 'ក្នុងកម្រិតសុវត្ថិភាព' : 'Within budget')}</div>
        </div>
        <div class="kpi-modern">
          <div class="text-xs font-semibold text-slate-500">${km ? 'អត្រាប្រើប្រាស់ថវិកា' : 'Utilization Rate'}</div>
          <div class="text-2xl font-bold font-mono-num mt-1">${overall.pct.toFixed(1)}%</div>
          <div class="budget-bar-track mt-2"><div class="budget-bar-fill" style="width:${Math.min(100, overall.pct)}%; background:${overall.pct>=100?'#dc2626':overall.pct>=80?'#d97706':'#16a34a'};"></div></div>
        </div>
      </div>

      <div class="card">
        <div class="flex flex-wrap justify-between items-center gap-3 mb-4 pb-4 border-b">
          <div class="flex flex-wrap items-center gap-2">
            <button onclick="budgetActiveTab='plans';renderBudgets()" class="btn btn-sm ${budgetActiveTab==='plans'?'btn-primary':'btn-secondary'}">💳 ${km ? 'ផែនការថវិកា' : 'Budget Plans'} (${plans.length})</button>
            <button onclick="budgetActiveTab='expenses';renderBudgets()" class="btn btn-sm ${budgetActiveTab==='expenses'?'btn-primary':'btn-secondary'}">🧾 ${km ? 'បញ្ជីចំណាយផ្ទាល់' : 'Expense Ledger'} (${expenses.length})</button>
            <select onchange="budgetCatFilter=this.value;renderBudgets()" class="input" style="width:200px;">
              <option value="">${km ? '-- គ្រប់ប្រភេទថវិកា --' : '-- All Categories --'}</option>
              ${BUDGET_CATEGORIES.map(c => `<option value="${c.code}" ${budgetCatFilter===c.code?'selected':''}>${escapeHtml(locName(c))}</option>`).join('')}
            </select>
          </div>
          <div class="flex gap-2 flex-wrap">
            <button onclick="exportBudgetsExcel()" class="btn btn-secondary btn-sm">${t('excelBtn')}</button>
            <button onclick="exportBudgetsPDF()" class="btn btn-secondary btn-sm">${t('pdfBtn')}</button>
            <button onclick="openExpenseModal()" class="btn btn-warning btn-sm">+ ${km ? 'កត់ត្រាចំណាយ' : 'Log Expense'}</button>
            <button onclick="openBudgetModal()" class="btn btn-primary btn-sm">+ ${km ? 'បង្កើតផែនការថវិកា' : 'Add Budget Plan'}</button>
          </div>
        </div>

        ${budgetActiveTab === 'plans' ? `
          <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
            ${plans.length ? plans.map(b => {
              const s = computeBudgetActualBreakdown(b);
              const warnPct = Number(b.alert_threshold || 80);
              const color = s.pct >= 100 ? '#dc2626' : (s.pct >= warnPct ? '#d97706' : '#16a34a');
              const badgeCls = s.pct >= 100 ? 'badge-red' : (s.pct >= warnPct ? 'badge-yellow' : 'badge-green');
              const statusTxt = s.pct >= 100 ? (km ? 'លើសថវិកា' : 'Over Budget') : (s.pct >= warnPct ? (km ? 'ជិតអស់ថវិកា' : 'Near Limit') : (km ? 'ធម្មតា' : 'Healthy'));
              return `
                <div class="p-4 rounded-xl border border-slate-200 bg-white budget-plan-card">
                  <div class="flex items-start justify-between gap-2 mb-2">
                    <div>
                      <div class="flex items-center gap-2 flex-wrap">
                        <span class="font-mono text-xs text-blue-600 font-bold">${escapeHtml(b.code)}</span>
                        <span class="badge badge-blue">${escapeHtml(getBudgetCategoryLabel(b.category))}</span>
                        <span class="badge ${badgeCls}">${statusTxt} (${s.pct.toFixed(1)}%)</span>
                      </div>
                      <h4 class="font-bold text-sm mt-1">${escapeHtml(b.title)}</h4>
                      <div class="text-xs text-slate-500 mt-0.5">${escapeHtml(b.period_type.toUpperCase())} · ${escapeHtml(b.period_value)} ${b.department_id ? '· ' + escapeHtml(getDeptName(b.department_id)) : ''}</div>
                    </div>
                    <div class="flex gap-1">
                      <button onclick="openBudgetModal(${b.id})" class="text-blue-600 hover:bg-blue-50 px-2 py-1 rounded text-xs">✏️</button>
                      <button onclick="deleteBudget(${b.id})" class="text-red-600 hover:bg-red-50 px-2 py-1 rounded text-xs">🗑️</button>
                    </div>
                  </div>
                  <div class="budget-bar-track my-3"><div class="budget-bar-fill" style="width:${Math.min(100, s.pct)}%;background:${color};"></div></div>
                  <div class="grid grid-cols-3 gap-2 text-xs">
                    <div><span class="text-slate-500">${km ? 'អនុញ្ញាត' : 'Budget'}:</span><div class="font-bold font-mono-num">$${s.allocated.toLocaleString(undefined,{minimumFractionDigits:2})}</div></div>
                    <div><span class="text-slate-500">${km ? 'ចំណាយសរុប' : 'Spent'}:</span><div class="font-bold font-mono-num text-amber-600">$${s.spent.toLocaleString(undefined,{minimumFractionDigits:2})}</div></div>
                    <div><span class="text-slate-500">${km ? 'នៅសល់' : 'Left'}:</span><div class="font-bold font-mono-num ${s.remaining < 0 ? 'text-red-600' : 'text-emerald-600'}">$${s.remaining.toLocaleString(undefined,{minimumFractionDigits:2})}</div></div>
                  </div>
                  <div class="mt-2 pt-2 border-t text-[11px] text-slate-500 flex justify-between">
                    <span>🤖 ${km ? 'ទាញស្វ័យប្រវត្តិ' : 'Auto-linked'}: $${s.linkedAuto.toFixed(2)}</span>
                    <span>🧾 ${km ? 'ចំណាយផ្ទាល់' : 'Direct Expenses'}: $${s.manualTotal.toFixed(2)}</span>
                  </div>
                </div>
              `;
            }).join('') : `<div class="col-span-2 text-center py-10 text-slate-400">${t('empNoData')}</div>`}
          </div>
        ` : `
          <div class="overflow-x-auto">
            <table class="w-full text-sm">
              <thead class="bg-slate-50 border-b">
                <tr>
                  <th class="text-left p-2.5">${t('code')}</th>
                  <th class="text-left p-2.5">${km ? 'ការពិពណ៌នាចំណាយ' : 'Description'}</th>
                  <th class="text-left p-2.5">${t('category')}</th>
                  <th class="text-left p-2.5">${km ? 'ផែនការថវិកា' : 'Budget Plan'}</th>
                  <th class="text-left p-2.5">${t('date')}</th>
                  <th class="text-right p-2.5">${km ? 'ទឹកប្រាក់ ($)' : 'Amount ($)'}</th>
                  <th class="text-right p-2.5">${t('actions')}</th>
                </tr>
              </thead>
              <tbody>
                ${expenses.length ? expenses.slice().reverse().map(x => {
                  const plan = (DB.budgets || []).find(b => b.id === Number(x.budget_id));
                  return `
                    <tr class="border-b hover:bg-slate-50">
                      <td class="p-2.5 font-mono text-xs text-blue-600">${escapeHtml(x.code)}</td>
                      <td class="p-2.5"><div class="font-medium">${escapeHtml(x.title)}</div><div class="text-xs text-slate-500">${escapeHtml(x.vendor || '')} ${escapeHtml(x.reference || '')}</div></td>
                      <td class="p-2.5 text-xs"><span class="badge badge-blue">${escapeHtml(getBudgetCategoryLabel(x.category))}</span></td>
                      <td class="p-2.5 text-xs">${escapeHtml(plan ? `${plan.code} - ${plan.title}` : '-')}</td>
                      <td class="p-2.5 text-xs">${x.expense_date || '-'}</td>
                      <td class="p-2.5 text-right font-bold font-mono-num text-amber-700">$${Number(x.amount || 0).toFixed(2)}</td>
                      <td class="p-2.5 text-right whitespace-nowrap">
                        <button onclick="openExpenseModal(${x.id})" class="text-blue-600 hover:bg-blue-50 px-2 py-1 rounded text-xs">✏️</button>
                        <button onclick="deleteExpense(${x.id})" class="text-red-600 hover:bg-red-50 px-2 py-1 rounded text-xs">🗑️</button>
                      </td>
                    </tr>
                  `;
                }).join('') : `<tr><td colspan="7" class="text-center p-8 text-slate-400">${t('empNoData')}</td></tr>`}
              </tbody>
            </table>
          </div>
        `}
      </div>
    </div>
  `;
}

function openBudgetModal(id = null) {
  const b = id ? DB.budgets.find(x => x.id === id) : null;
  const km = currentLang === 'km';
  document.getElementById('modalContainer').classList.add('modal-md');
  document.getElementById('modalTitle').textContent = b ? `✏️ ${t('edit')}: ${b.code}` : `💳 ${km ? 'បង្កើតផែនការថវិកាថ្មី' : 'New Budget Plan'}`;
  document.getElementById('modalBody').innerHTML = `
    <form onsubmit="saveBudget(event, ${id || 'null'})" class="space-y-4">
      <div><label class="text-sm font-medium">${km ? 'ឈ្មោះផែនការថវិកា' : 'Budget Title'} <span class="text-red-500">*</span></label><input id="bdg_title" class="input" required value="${escapeHtml(b?.title || '')}"></div>
      <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
        <div><label class="text-sm font-medium">${t('category')}</label><select id="bdg_cat" class="input">${BUDGET_CATEGORIES.map(c => `<option value="${c.code}" ${b?.category===c.code?'selected':''}>${escapeHtml(locName(c))}</option>`).join('')}</select></div>
        <div><label class="text-sm font-medium">${t('department')}</label><select id="bdg_dept" class="input"><option value="">${km ? 'គ្រប់ផ្នែក (Company-wide)' : 'All Departments'}</option>${DB.departments.map(d => `<option value="${d.id}" ${b?.department_id===d.id?'selected':''}>${escapeHtml(locName(d))}</option>`).join('')}</select></div>
        <div><label class="text-sm font-medium">${km ? 'រយៈពេល' : 'Period Type'}</label><select id="bdg_ptype" class="input"><option value="monthly" ${(!b || b.period_type==='monthly')?'selected':''}>${km ? 'ប្រចាំខែ (YYYY-MM)' : 'Monthly'}</option><option value="quarterly" ${b?.period_type==='quarterly'?'selected':''}>${km ? 'ប្រចាំត្រីមាស (YYYY-Q1)' : 'Quarterly'}</option><option value="yearly" ${b?.period_type==='yearly'?'selected':''}>${km ? 'ប្រចាំឆ្នាំ (YYYY)' : 'Yearly'}</option></select></div>
        <div><label class="text-sm font-medium">${km ? 'តម្លៃកាលបរិច្ឆេទ (ឧ. 2026-12)' : 'Period Value'}</label><input id="bdg_pval" class="input" required value="${escapeHtml(b?.period_value || new Date().toISOString().slice(0,7))}"></div>
        <div><label class="text-sm font-medium">${km ? 'ទឹកប្រាក់ថវិកា ($)' : 'Allocated Amount ($)'} <span class="text-red-500">*</span></label><input id="bdg_amt" type="number" step="0.01" min="0" class="input" required value="${b?.allocated_amount ?? 1000}"></div>
        <div><label class="text-sm font-medium">${km ? 'ជូនដំណឹងពេលដល់ (%)' : 'Alert Threshold (%)'}</label><input id="bdg_thresh" type="number" min="10" max="100" class="input" value="${b?.alert_threshold ?? 80}"></div>
      </div>
      <div><label class="text-sm font-medium">${t('notes')}</label><textarea id="bdg_notes" rows="2" class="input">${escapeHtml(b?.notes || '')}</textarea></div>
      <div class="flex justify-end gap-2 pt-3 border-t">
        <button type="button" onclick="closeModal()" class="btn btn-secondary">${t('cancel')}</button>
        <button type="submit" class="btn btn-primary">💾 ${t('save')}</button>
      </div>
    </form>
  `;
  openModal();
}

function saveBudget(e, id = null) {
  e.preventDefault();
  const payload = {
    title: document.getElementById('bdg_title').value.trim(),
    category: document.getElementById('bdg_cat').value,
    department_id: +document.getElementById('bdg_dept').value || null,
    period_type: document.getElementById('bdg_ptype').value,
    period_value: document.getElementById('bdg_pval').value.trim(),
    allocated_amount: +document.getElementById('bdg_amt').value || 0,
    alert_threshold: +document.getElementById('bdg_thresh').value || 80,
    notes: document.getElementById('bdg_notes').value.trim(),
    status: 'active'
  };
  if (!payload.title) return toast('❌ ' + t('fillRequired'), 'error');
  if (id) {
    const existing = DB.budgets.find(x => x.id === id);
    if (existing) Object.assign(existing, payload);
    logAudit(currentUser?.id, 'UPDATE_BUDGET', 'budgets', id, `Updated budget ${payload.title}`);
    toast('✅ ' + t('updatedMsg'));
  } else {
    const newId = DB.nextId.budget++;
    DB.budgets.push({ id: newId, code: 'BDG-' + String(newId).padStart(3, '0'), ...payload, created_at: new Date().toISOString() });
    logAudit(currentUser?.id, 'CREATE_BUDGET', 'budgets', newId, `Created budget ${payload.title}`);
    toast('✅ ' + t('addedMsg'));
  }
  saveDB(); closeModal(); renderBudgets();
}

function deleteBudget(id) {
  if (!confirm(t('deleteConfirm'))) return;
  DB.budgets = DB.budgets.filter(x => x.id !== id);
  saveDB(); renderBudgets(); toast('🗑️ ' + t('deletedMsg'));
}

function openExpenseModal(id = null) {
  const x = id ? DB.expenses.find(i => i.id === id) : null;
  const km = currentLang === 'km';
  document.getElementById('modalContainer').classList.add('modal-md');
  document.getElementById('modalTitle').textContent = x ? `✏️ ${t('edit')}: ${x.code}` : `🧾 ${km ? 'កត់ត្រាចំណាយថ្មី' : 'Log New Expense'}`;
  document.getElementById('modalBody').innerHTML = `
    <form onsubmit="saveExpense(event, ${id || 'null'})" class="space-y-4">
      <div><label class="text-sm font-medium">${km ? 'បរិយាយចំណាយ' : 'Expense Description'} <span class="text-red-500">*</span></label><input id="exp_title" class="input" required value="${escapeHtml(x?.title || '')}"></div>
      <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
        <div><label class="text-sm font-medium">${km ? 'ភ្ជាប់ផែនការថវិកា' : 'Link Budget Plan'}</label><select id="exp_budget" class="input"><option value="">${t('none')}</option>${(DB.budgets||[]).map(b => `<option value="${b.id}" ${x?.budget_id===b.id?'selected':''}>${escapeHtml(b.code)} - ${escapeHtml(b.title)}</option>`).join('')}</select></div>
        <div><label class="text-sm font-medium">${t('category')}</label><select id="exp_cat" class="input">${BUDGET_CATEGORIES.map(c => `<option value="${c.code}" ${x?.category===c.code?'selected':''}>${escapeHtml(locName(c))}</option>`).join('')}</select></div>
        <div><label class="text-sm font-medium">${km ? 'ទឹកប្រាក់ ($)' : 'Amount ($)'} <span class="text-red-500">*</span></label><input id="exp_amt" type="number" step="0.01" min="0" class="input" required value="${x?.amount ?? 0}"></div>
        <div><label class="text-sm font-medium">${t('date')}</label><input id="exp_date" type="date" class="input" required value="${x?.expense_date || new Date().toISOString().split('T')[0]}"></div>
        <div><label class="text-sm font-medium">${km ? 'អ្នកផ្គត់ផ្គង់ / ហាង' : 'Vendor / Payee'}</label><input id="exp_vendor" class="input" value="${escapeHtml(x?.vendor || '')}"></div>
        <div><label class="text-sm font-medium">${km ? 'លេខវិក្កយបត្រ' : 'Invoice / Ref'}</label><input id="exp_ref" class="input" value="${escapeHtml(x?.reference || '')}"></div>
      </div>
      <div><label class="text-sm font-medium">${t('notes')}</label><input id="exp_notes" class="input" value="${escapeHtml(x?.notes || '')}"></div>
      <div class="flex justify-end gap-2 pt-3 border-t">
        <button type="button" onclick="closeModal()" class="btn btn-secondary">${t('cancel')}</button>
        <button type="submit" class="btn btn-primary">💾 ${t('save')}</button>
      </div>
    </form>
  `;
  openModal();
}

function saveExpense(e, id = null) {
  e.preventDefault();
  const payload = {
    title: document.getElementById('exp_title').value.trim(),
    budget_id: +document.getElementById('exp_budget').value || null,
    category: document.getElementById('exp_cat').value,
    amount: +document.getElementById('exp_amt').value || 0,
    expense_date: document.getElementById('exp_date').value,
    vendor: document.getElementById('exp_vendor').value.trim(),
    reference: document.getElementById('exp_ref').value.trim(),
    notes: document.getElementById('exp_notes').value.trim(),
    status: 'approved'
  };
  if (!payload.title || payload.amount <= 0) return toast('❌ ' + t('fillRequired'), 'error');
  if (id) {
    const ex = DB.expenses.find(i => i.id === id);
    if (ex) Object.assign(ex, payload);
    toast('✅ ' + t('updatedMsg'));
  } else {
    const newId = DB.nextId.expense++;
    DB.expenses.push({ id: newId, code: 'EXP-' + String(newId).padStart(4, '0'), ...payload, created_at: new Date().toISOString() });
    logAudit(currentUser?.id, 'CREATE_EXPENSE', 'budgets', newId, `${payload.title} ($${payload.amount})`);
    toast('✅ ' + t('addedMsg'));
  }
  budgetActiveTab = 'expenses';
  saveDB(); closeModal(); renderBudgets();
}

function deleteExpense(id) {
  if (!confirm(t('deleteConfirm'))) return;
  DB.expenses = DB.expenses.filter(x => x.id !== id);
  saveDB(); renderBudgets(); toast('🗑️ ' + t('deletedMsg'));
}

function exportBudgetsExcel() {
  const data = (DB.budgets || []).map(b => {
    const s = computeBudgetActualBreakdown(b);
    return { Code: b.code, Title: b.title, Category: getBudgetCategoryLabel(b.category), Period: `${b.period_type}:${b.period_value}`, Allocated: b.allocated_amount, Spent: s.spent, Remaining: s.remaining, UtilizationPct: s.pct.toFixed(1) + '%' };
  });
  if (!data.length) return toast('❌ ' + t('empNoData'), 'error');
  exportXLSX(data, 'Budgets_Report');
}

function exportBudgetsPDF() {
  const plans = DB.budgets || [];
  if (!plans.length) return toast('❌ ' + t('empNoData'), 'error');
  const overall = computeOverallBudgetStats();
  openGenericReportPDF(
    'របាយការណ៍ផែនការថវិកា និងការចំណាយ',
    'Budget & Expense Variance Report',
    [
      { label: 'ថវិកាអនុញ្ញាត', value: '$' + overall.totalAllocated.toFixed(2), color: '#1e40af' },
      { label: 'ចំណាយជាក់ស្ដែង', value: '$' + overall.totalSpent.toFixed(2), color: '#d97706' },
      { label: 'នៅសល់', value: '$' + overall.remaining.toFixed(2), color: overall.remaining < 0 ? '#dc2626' : '#16a34a' },
      { label: 'ប្រើប្រាស់ (%)', value: overall.pct.toFixed(1) + '%', color: '#7c3aed' }
    ],
    [['កូដ', 'ផែនការថវិកា', 'ប្រភេទ', 'កាលបរិច្ឆេទ', 'ថវិកា ($)', 'ចំណាយ ($)', 'នៅសល់ ($)', '%']],
    plans.map(b => {
      const s = computeBudgetActualBreakdown(b);
      return [b.code, b.title, getBudgetCategoryLabel(b.category), b.period_value, '$' + s.allocated.toFixed(2), '$' + s.spent.toFixed(2), '$' + s.remaining.toFixed(2), s.pct.toFixed(1) + '%'];
    })
  );
}

// =====================================================
// MODULE B: AUTO-NOTIFICATIONS RULE ENGINE & CENTER
// =====================================================
function getNotificationRules() {
  if (!DB.notificationRules) DB.notificationRules = { ...DEFAULT_NOTIFICATION_RULES, readIds: [], dismissedIds: [] };
  return DB.notificationRules;
}

function generateAutoNotifications() {
  const rules = getNotificationRules();
  const readSet = new Set(rules.readIds || []);
  const dismissedSet = new Set(rules.dismissedIds || []);
  const km = currentLang === 'km';
  const now = new Date();
  const daysUntil = dStr => dStr ? Math.ceil((new Date(dStr) - now) / (1000 * 60 * 60 * 24)) : null;
  const alerts = [];

  const pushAlert = item => {
    if (dismissedSet.has(item.id)) return;
    alerts.push({ ...item, isRead: readSet.has(item.id) });
  };

  // 1. Budgets Over or Near Limit
  (DB.budgets || []).filter(b => b.status === 'active').forEach(b => {
    const s = computeBudgetActualBreakdown(b);
    const thresh = Number(b.alert_threshold || rules.budgetWarningPct || 80);
    if (s.pct >= 100) {
      pushAlert({ id: `bdg_over_${b.id}`, category: 'budget', severity: 'critical', icon: '🚨', targetPage: 'budgets', title: km ? `ថវិកាលើសកំណត់: ${b.title}` : `Budget Exceeded: ${b.title}`, desc: km ? `ចំណាយ $${s.spent.toFixed(2)} / $${s.allocated.toFixed(2)} (${s.pct.toFixed(1)}%)` : `Spent $${s.spent.toFixed(2)} / $${s.allocated.toFixed(2)} (${s.pct.toFixed(1)}%)` });
    } else if (s.pct >= thresh) {
      pushAlert({ id: `bdg_warn_${b.id}`, category: 'budget', severity: 'warning', icon: '💳', targetPage: 'budgets', title: km ? `ថវិកាជិតអស់: ${b.title}` : `Budget Near Limit: ${b.title}`, desc: km ? `បានប្រើ ${s.pct.toFixed(1)}% (នៅសល់ $${s.remaining.toFixed(2)})` : `${s.pct.toFixed(1)}% used ($${s.remaining.toFixed(2)} left)` });
    }
  });

  // 2. Low / Out Inventory
  if (rules.lowStockAlert !== false) {
    (DB.inventory || []).forEach(i => {
      if (Number(i.quantity) <= 0) {
        pushAlert({ id: `inv_out_${i.id}`, category: 'inventory', severity: 'critical', icon: '📦', targetPage: 'inventory', title: km ? `អស់ស្តុកទំនិញ: ${locName(i)}` : `Out of Stock: ${locName(i)}`, desc: `${i.code} · ${km ? 'សូមបញ្ជាទិញបន្ទាន់' : 'Reorder immediately'}` });
      } else if (Number(i.quantity) <= Number(i.min_stock)) {
        pushAlert({ id: `inv_low_${i.id}`, category: 'inventory', severity: 'warning', icon: '⚠️', targetPage: 'inventory', title: km ? `ស្តុកទាប: ${locName(i)}` : `Low Stock: ${locName(i)}`, desc: km ? `នៅសល់ ${i.quantity} (អប្បបរមា ${i.min_stock})` : `${i.quantity} remaining (min ${i.min_stock})` });
      }
    });
  }

  // 3. Pending Approvals (Leaves, POs, Payroll)
  if (rules.pendingApprovalAlert !== false) {
    (DB.leaves || []).filter(l => l.status === 'pending').forEach(l => {
      pushAlert({ id: `leave_p_${l.id}`, category: 'approvals', severity: 'warning', icon: '🏖️', targetPage: 'leave', title: t('notifPendingLeave'), desc: `${getEmpName(l.employee_id)} · ${l.total_days} ${t('leaveDays')} (${l.start_date})` });
    });
    (DB.purchaseOrders || []).filter(p => p.status === 'pending').forEach(p => {
      pushAlert({ id: `po_p_${p.id}`, category: 'approvals', severity: 'warning', icon: '🛒', targetPage: 'purchase', title: t('dashPendingPO'), desc: `${p.code} · ${getSupName(p.supplier_id)} · $${Number(p.total || 0).toFixed(2)}` });
    });
    const pendPay = getPendingPayrollCount();
    if (pendPay > 0) {
      pushAlert({ id: `pay_draft_${now.getMonth()+1}_${now.getFullYear()}`, category: 'approvals', severity: 'info', icon: '💰', targetPage: 'payroll', title: km ? 'ប្រាក់ខែរង់ចាំអនុម័ត' : 'Draft Payroll Pending', desc: `${pendPay} ${t('employees_plural')} (${now.getMonth()+1}/${now.getFullYear()})` });
    }
  }

  // 4. Expiring Contracts, Warranties, National IDs, Licenses
  (DB.contracts || []).filter(c => c.status === 'active' && c.end_date).forEach(c => {
    const dl = daysUntil(c.end_date);
    if (dl !== null && dl <= (rules.contractExpiryDays || 30)) {
      pushAlert({ id: `con_exp_${c.id}`, category: 'expiry', severity: dl < 0 ? 'critical' : 'warning', icon: '📝', targetPage: 'contracts', title: km ? (dl < 0 ? `កិច្ចសន្យាផុតកំណត់: ${c.title}` : `កិច្ចសន្យាជិតផុតកំណត់: ${c.title}`) : `Contract Expiry: ${c.title}`, desc: `${c.code} · ${dl < 0 ? (km ? 'ផុតកំណត់ហើយ' : 'Expired') : `${dl} ${km ? 'ថ្ងៃទៀត' : 'days left'}`} (${c.end_date})` });
    }
  });

  (DB.assets || []).filter(a => a.warranty_expiry && a.status !== 'disposed').forEach(a => {
    const dl = daysUntil(a.warranty_expiry);
    if (dl !== null && dl <= (rules.warrantyExpiryDays || 30)) {
      pushAlert({ id: `war_exp_${a.id}`, category: 'expiry', severity: dl < 0 ? 'info' : 'warning', icon: '🛡️', targetPage: 'assets', title: km ? `ការធានាសម្ភារៈ: ${a.item_name}` : `Asset Warranty: ${a.item_name}`, desc: `${a.asset_id} · ${dl < 0 ? (km ? 'ផុតការធានា' : 'Warranty expired') : `${dl} ${km ? 'ថ្ងៃទៀតផុតធានា' : 'days left'}`} (${a.warranty_expiry})` });
    }
  });

  (DB.employees || []).filter(e => e.status === 'active').forEach(e => {
    const idDays = daysUntil(e.national_id_expiry);
    if (idDays !== null && idDays <= (rules.idExpiryDays || 45)) {
      pushAlert({ id: `emp_id_${e.id}`, category: 'expiry', severity: idDays < 0 ? 'critical' : 'warning', icon: '🪪', targetPage: 'employees', title: km ? `អត្តសញ្ញាណប័ណ្ណ: ${e.full_name}` : `National ID Expiry: ${e.full_name}`, desc: `${e.employee_id || e.code} · ${e.national_id_expiry}` });
    }
    const licDays = daysUntil(e.driver_license_expiry);
    if (licDays !== null && licDays <= (rules.licenseExpiryDays || 45)) {
      pushAlert({ id: `emp_lic_${e.id}`, category: 'expiry', severity: licDays < 0 ? 'critical' : 'warning', icon: '🚗', targetPage: 'employees', title: km ? `ប័ណ្ណបើកបរ: ${e.full_name}` : `Driver License Expiry: ${e.full_name}`, desc: `${e.employee_id || e.code} · ${e.driver_license_expiry}` });
    }
  });

  // 5. Broken Vehicles / Assets Under Repair
  if (rules.maintenanceAlert !== false) {
    (DB.vehicles || []).filter(v => v.status === 'broken' || v.status === 'in_maintenance').forEach(v => {
      pushAlert({ id: `veh_${v.id}`, category: 'maintenance', severity: v.status === 'broken' ? 'critical' : 'warning', icon: '🔧', targetPage: 'vehicles', title: km ? `រថយន្តត្រូវការជួសជុល: ${v.plate_no}` : `Vehicle Issue: ${v.plate_no}`, desc: `${v.driver_name || '-'} · ${v.problem || v.status}` });
    });
    (DB.assets || []).filter(a => a.status === 'under_repair' || a.status === 'damaged').forEach(a => {
      pushAlert({ id: `ast_rep_${a.id}`, category: 'maintenance', severity: 'warning', icon: '💼', targetPage: 'assets', title: km ? `សម្ភារៈកំពុងជួសជុល/ខូច: ${a.item_name}` : `Asset Needs Repair: ${a.item_name}`, desc: `${a.asset_id} · ${locAssetStatus(a.status)}` });
    });
  }

  const order = { critical: 0, warning: 1, info: 2 };
  return alerts.sort((a, b) => (a.isRead - b.isRead) || (order[a.severity] - order[b.severity]));
}

function markNotificationRead(id) {
  const r = getNotificationRules();
  if (!r.readIds.includes(id)) r.readIds.push(id);
  saveDB();
}

function markAllNotificationsRead() {
  const r = getNotificationRules();
  generateAutoNotifications().forEach(a => { if (!r.readIds.includes(a.id)) r.readIds.push(a.id); });
  saveDB();
  toast('✅ ' + (currentLang === 'km' ? 'បានអានការជូនដំណឹងទាំងអស់' : 'All notifications marked read'));
}

function dismissNotification(id) {
  const r = getNotificationRules();
  if (!r.dismissedIds.includes(id)) r.dismissedIds.push(id);
  saveDB();
}

function restoreDismissedNotifications() {
  const r = getNotificationRules();
  r.dismissedIds = [];
  r.readIds = [];
  saveDB();
  renderNotifications();
  toast('🔄 ' + (currentLang === 'km' ? 'បានស្ដារការជូនដំណឹងឡើងវិញ' : 'Notifications restored'));
}

let notifCatFilter = 'all';

function renderNotifications() {
  const km = currentLang === 'km';
  const rules = getNotificationRules();
  const all = generateAutoNotifications();
  const visible = notifCatFilter === 'all' ? all : all.filter(a => a.category === notifCatFilter);

  document.getElementById('pageContent').innerHTML = `
    <div class="grid grid-cols-1 lg:grid-cols-3 gap-6">
      <div class="lg:col-span-2 card">
        <div class="flex flex-wrap justify-between items-center gap-3 mb-4 pb-4 border-b">
          <div>
            <h3 class="font-bold text-lg">🔔 ${km ? 'ការជូនដំណឹងស្វ័យប្រវត្តិ' : 'Automated Alerts'} (${all.length})</h3>
            <p class="text-xs text-slate-500 mt-0.5">${km ? 'វិភាគទិន្នន័យស្តុក ថវិកា កិច្ចសន្យា ការធានាសម្ភារៈ និងសំណើរង់ចាំដោយស្វ័យប្រវត្តិ' : 'Continuously monitors budgets, low stock, expiring contracts, warranties & repairs'}</p>
          </div>
          <div class="flex gap-2">
            <button onclick="markAllNotificationsRead();renderNotifications()" class="btn btn-secondary btn-sm">✓ ${km ? 'អានទាំងអស់' : 'Mark All Read'}</button>
            <button onclick="restoreDismissedNotifications()" class="btn btn-secondary btn-sm">🔄 ${km ? 'បង្ហាញឡើងវិញ' : 'Reset'}</button>
          </div>
        </div>

        <div class="flex flex-wrap gap-2 mb-4">
          ${[
            ['all', km ? 'ទាំងអស់' : 'All'],
            ['budget', km ? '💳 ថវិកា' : '💳 Budget'],
            ['inventory', km ? '📦 ស្តុក' : '📦 Inventory'],
            ['approvals', km ? '⏳ រង់ចាំអនុម័ត' : '⏳ Approvals'],
            ['expiry', km ? '📅 ជិតផុតកំណត់' : '📅 Expiring'],
            ['maintenance', km ? '🔧 ជួសជុល' : '🔧 Maintenance']
          ].map(([k, lbl]) => `<button onclick="notifCatFilter='${k}';renderNotifications()" class="btn btn-sm ${notifCatFilter===k?'btn-primary':'btn-secondary'}">${lbl}</button>`).join('')}
        </div>

        <div class="space-y-2.5">
          ${visible.length ? visible.map(a => {
            const sevBadge = a.severity === 'critical' ? 'badge-red' : (a.severity === 'warning' ? 'badge-yellow' : 'badge-blue');
            return `
              <div class="notif-card ${a.isRead ? '' : 'unread'} flex items-start gap-3">
                <div class="w-10 h-10 rounded-xl bg-slate-100 flex items-center justify-center text-xl shrink-0">${a.icon}</div>
                <div class="flex-1 min-w-0">
                  <div class="flex items-center gap-2 flex-wrap">
                    <span class="font-bold text-sm">${escapeHtml(a.title)}</span>
                    <span class="badge ${sevBadge}">${a.severity.toUpperCase()}</span>
                    ${!a.isRead ? `<span class="badge badge-blue">${km ? 'ថ្មី' : 'New'}</span>` : ''}
                  </div>
                  <p class="text-xs text-slate-600 mt-1">${escapeHtml(a.desc)}</p>
                </div>
                <div class="flex items-center gap-1.5 shrink-0">
                  <button onclick="markNotificationRead('${escapeHtml(a.id)}');showPage('${escapeHtml(a.targetPage)}')" class="btn btn-primary btn-sm">${km ? 'ពិនិត្យ' : 'Open'}</button>
                  <button onclick="dismissNotification('${escapeHtml(a.id)}');renderNotifications()" class="btn btn-secondary btn-sm">✕</button>
                </div>
              </div>
            `;
          }).join('') : `<p class="text-center py-12 text-slate-400">${t('notifEmpty')}</p>`}
        </div>
      </div>

      <div class="card h-fit">
        <h3 class="font-bold mb-1">⚙️ ${km ? 'កំណត់លក្ខខណ្ឌជូនដំណឹង' : 'Alert Rules & Thresholds'}</h3>
        <p class="text-xs text-slate-500 mb-4">${km ? 'កំណត់ចំនួនថ្ងៃ ឬភាគរយជាមុនដើម្បីឱ្យប្រព័ន្ធព្រមានស្វ័យប្រវត្តិ' : 'Customize lead times and percentages for automated warnings'}</p>
        <form onsubmit="saveNotificationRules(event)" class="space-y-3 text-sm">
          <div><label class="text-xs text-slate-500">${km ? 'ព្រមានកិច្ចសន្យាជិតផុតកំណត់ (ថ្ងៃ)' : 'Contract Expiry Lead Days'}</label><input id="nr_contract" type="number" min="1" max="365" class="input" value="${rules.contractExpiryDays || 30}"></div>
          <div><label class="text-xs text-slate-500">${km ? 'ព្រមានការធានាសម្ភារៈ (ថ្ងៃ)' : 'Asset Warranty Lead Days'}</label><input id="nr_warranty" type="number" min="1" max="365" class="input" value="${rules.warrantyExpiryDays || 30}"></div>
          <div><label class="text-xs text-slate-500">${km ? 'ព្រមានអត្តសញ្ញាណប័ណ្ណ (ថ្ងៃ)' : 'National ID Expiry Lead Days'}</label><input id="nr_id" type="number" min="1" max="365" class="input" value="${rules.idExpiryDays || 45}"></div>
          <div><label class="text-xs text-slate-500">${km ? 'ព្រមានប័ណ្ណបើកបរ (ថ្ងៃ)' : 'Driver License Lead Days'}</label><input id="nr_lic" type="number" min="1" max="365" class="input" value="${rules.licenseExpiryDays || 45}"></div>
          <div><label class="text-xs text-slate-500">${km ? 'ព្រមានថវិកាជិតអស់ (%)' : 'Budget Warning Threshold (%)'}</label><input id="nr_bdg" type="number" min="10" max="100" class="input" value="${rules.budgetWarningPct || 80}"></div>
          <label class="flex items-center gap-2 pt-1 cursor-pointer"><input id="nr_low" type="checkbox" ${rules.lowStockAlert !== false ? 'checked' : ''}><span class="text-xs">${km ? 'បើកការជូនដំណឹងស្តុកទាប/អស់' : 'Low & Out-of-Stock Alerts'}</span></label>
          <label class="flex items-center gap-2 cursor-pointer"><input id="nr_app" type="checkbox" ${rules.pendingApprovalAlert !== false ? 'checked' : ''}><span class="text-xs">${km ? 'បើកការជូនដំណឹងសំណើរង់ចាំអនុម័ត' : 'Pending Approval Alerts'}</span></label>
          <label class="flex items-center gap-2 cursor-pointer"><input id="nr_mnt" type="checkbox" ${rules.maintenanceAlert !== false ? 'checked' : ''}><span class="text-xs">${km ? 'បើកការជូនដំណឹងរថយន្ត/សម្ភារៈខូច' : 'Maintenance & Breakdown Alerts'}</span></label>
          <button type="submit" class="btn btn-primary w-full mt-2">💾 ${t('save')}</button>
        </form>
      </div>
    </div>
  `;
}

function saveNotificationRules(e) {
  e.preventDefault();
  const r = getNotificationRules();
  r.contractExpiryDays = +document.getElementById('nr_contract').value || 30;
  r.warrantyExpiryDays = +document.getElementById('nr_warranty').value || 30;
  r.idExpiryDays = +document.getElementById('nr_id').value || 45;
  r.licenseExpiryDays = +document.getElementById('nr_lic').value || 45;
  r.budgetWarningPct = +document.getElementById('nr_bdg').value || 80;
  r.lowStockAlert = !!document.getElementById('nr_low').checked;
  r.pendingApprovalAlert = !!document.getElementById('nr_app').checked;
  r.maintenanceAlert = !!document.getElementById('nr_mnt').checked;
  saveDB(); renderNotifications(); toast('✅ ' + t('savedMsg'));
}

// =====================================================
// MODULE C: QUICK ASSET SEARCH (Ctrl+K) + QR TAG PDF
// =====================================================
let _qsResults = [];
let _qsSelected = null;

function openQuickAssetSearch(initialQuery = '') {
  const km = currentLang === 'km';
  document.getElementById('modalContainer').classList.add('modal-xl');
  document.getElementById('modalContainer').classList.remove('modal-lg', 'modal-md');
  document.getElementById('modalTitle').textContent = `🔍 ${km ? 'ស្វែងរកសម្ភារៈ និងស្តុករហ័ស (Ctrl+K)' : 'Quick Asset & Stock Search (Ctrl+K)'}`;
  document.getElementById('modalBody').innerHTML = `
    <div class="space-y-4">
      <div class="flex flex-wrap gap-2">
        <input id="qs_input" class="input flex-1" placeholder="${km ? 'វាយកូដសម្ភារៈ (AST-...), S/N, ឈ្មោះ, ម៉ាក, អ្នកកាន់, ឬទំនិញក្នុងស្តុក...' : 'Type Asset ID, Serial No., Name, Brand, Holder, or Stock item...'}" value="${escapeHtml(initialQuery)}" oninput="filterQuickSearch()">
        <select id="qs_scope" class="input" style="width:170px;" onchange="filterQuickSearch()">
          <option value="all">${km ? 'ទាំងអស់ (Assets + Stock)' : 'All (Assets + Stock)'}</option>
          <option value="asset">${km ? '💼 សម្ភារៈក្រុមហ៊ុន' : '💼 Company Assets'}</option>
          <option value="inventory">${km ? '📦 ស្តុកទំនិញ' : '📦 Inventory'}</option>
        </select>
      </div>
      <div class="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div class="lg:col-span-5 border rounded-xl p-2 max-h-[56vh] overflow-y-auto space-y-1.5" id="qs_list"></div>
        <div class="lg:col-span-7 border rounded-xl p-4 bg-slate-50" id="qs_detail"></div>
      </div>
    </div>
  `;
  openModal();
  filterQuickSearch();
  setTimeout(() => document.getElementById('qs_input')?.focus(), 60);
}

function filterQuickSearch() {
  const q = (document.getElementById('qs_input')?.value || '').trim().toLowerCase();
  const scope = document.getElementById('qs_scope')?.value || 'all';
  const km = currentLang === 'km';
  const items = [];

  if (scope === 'all' || scope === 'asset') {
    (DB.assets || []).forEach(a => {
      const hay = `${a.asset_id} ${a.item_name} ${a.brand} ${a.model} ${a.serial_number} ${a.plate_no || ''} ${a.chassis_no || ''} ${a.engine_no || ''} ${a.current_holder_name} ${a.location_name} ${a.category_name}`.toLowerCase();
      if (!q || hay.includes(q)) items.push({ kind: 'asset', id: a.id, data: a });
    });
  }
  if (scope === 'all' || scope === 'inventory') {
    (DB.inventory || []).forEach(i => {
      const hay = `${i.code} ${i.name} ${i.name_km} ${i.name_en} ${i.category} ${i.location_name}`.toLowerCase();
      if (!q || hay.includes(q)) items.push({ kind: 'inventory', id: i.id, data: i });
    });
  }

  _qsResults = items;
  const listEl = document.getElementById('qs_list');
  if (!listEl) return;
  if (!items.length) {
    listEl.innerHTML = `<div class="text-center py-10 text-slate-400 text-xs">${t('empNoData')}</div>`;
    document.getElementById('qs_detail').innerHTML = `<div class="text-center py-16 text-slate-400 text-sm">${km ? 'មិនមានទិន្នន័យត្រូវនឹងការស្វែងរកទេ' : 'No matching items found'}</div>`;
    return;
  }

  if (!_qsSelected || !items.some(x => x.kind === _qsSelected.kind && x.id === _qsSelected.id)) {
    _qsSelected = { kind: items[0].kind, id: items[0].id };
  }

  listEl.innerHTML = items.slice(0, 80).map(item => {
    const isSel = _qsSelected && _qsSelected.kind === item.kind && _qsSelected.id === item.id;
    if (item.kind === 'asset') {
      const a = item.data;
      return `
        <div onclick="selectQuickSearchItem('asset', ${a.id})" class="quick-search-item ${isSel ? 'selected' : ''}">
          <div class="flex items-center justify-between gap-2">
            <span class="font-mono text-xs font-bold text-blue-600">${escapeHtml(a.asset_id)}</span>
            <span class="badge badge-blue">${escapeHtml(locAssetStatus(a.status))}</span>
          </div>
          <div class="font-semibold text-sm mt-0.5">${escapeHtml(a.item_name)}</div>
          <div class="text-[11px] text-slate-500">${a.plate_no ? `🚛 ${escapeHtml(a.plate_no)} · ` : ''}${escapeHtml(a.serial_number || 'No S/N')} · ${escapeHtml(a.current_holder_name || a.location_name || '-')}</div>
        </div>
      `;
    } else {
      const i = item.data;
      return `
        <div onclick="selectQuickSearchItem('inventory', ${i.id})" class="quick-search-item ${isSel ? 'selected' : ''}">
          <div class="flex items-center justify-between gap-2">
            <span class="font-mono text-xs font-bold text-emerald-700">${escapeHtml(i.code)}</span>
            <span class="badge ${i.quantity <= 0 ? 'badge-red' : i.quantity <= i.min_stock ? 'badge-yellow' : 'badge-green'}">${i.quantity} ${escapeHtml(i.unit || '')}</span>
          </div>
          <div class="font-semibold text-sm mt-0.5">${escapeHtml(locName(i))}</div>
          <div class="text-[11px] text-slate-500">${escapeHtml(i.location_name || '-')} · $${Number(i.unit_price || 0).toFixed(2)}</div>
        </div>
      `;
    }
  }).join('');

  renderQuickSearchDetail();
}

function selectQuickSearchItem(kind, id) {
  _qsSelected = { kind, id };
  filterQuickSearch();
}

function renderQuickSearchDetail() {
  const det = document.getElementById('qs_detail');
  if (!det || !_qsSelected) return;
  const km = currentLang === 'km';
  if (_qsSelected.kind === 'asset') {
    const a = DB.assets.find(x => x.id === _qsSelected.id);
    if (!a) return;
    const cat = DB.assetCategories.find(c => c.id === a.category_id);
    const guide = ASSET_GROUP_SPECS_GUIDE[a.category_group] || ASSET_GROUP_SPECS_GUIDE['Office Equipment'];
    det.innerHTML = `
      <div class="space-y-4">
        <div class="flex items-start justify-between gap-3">
          <div>
            <div class="font-mono text-xs font-bold text-blue-600">${escapeHtml(a.asset_id)}</div>
            <h3 class="text-lg font-bold">${escapeHtml(a.item_name)}</h3>
            <div class="text-xs text-slate-500">${escapeHtml(cat ? locName(cat) : (a.category_name || ''))} · ${escapeHtml(a.brand || '-')} ${escapeHtml(a.model || '')}</div>
          </div>
          <div class="flex gap-1.5 flex-wrap">
            <span class="badge badge-blue">${escapeHtml(locAssetStatus(a.status))}</span>
            <span class="badge badge-gray">${escapeHtml(locAssetCondition(a.condition || 'good'))}</span>
          </div>
        </div>
        <div class="grid grid-cols-2 gap-2.5 text-xs bg-white p-3 rounded-xl border">
          <div><span class="text-slate-500">Serial No:</span> <b class="font-mono">${escapeHtml(a.serial_number || '-')}</b></div>
          ${a.plate_no ? `<div><span class="text-amber-700 font-semibold">🚛 ស្លាកលេខ:</span> <b class="font-mono text-amber-800">${escapeHtml(a.plate_no)}</b></div>` : ''}
          <div><span class="text-slate-500">${t('location')}:</span> <b>${escapeHtml(a.location_name || '-')}</b></div>
          <div><span class="text-slate-500">${t('assetHolder')}:</span> <b>${escapeHtml(a.current_holder_name || '-')}</b></div>
          <div><span class="text-slate-500">${t('assetPurchasePrice')}:</span> <b class="text-emerald-700">$${Number(a.purchase_price || 0).toFixed(2)}</b></div>
          <div><span class="text-slate-500">${t('assetPurchaseDate')}:</span> <b>${a.purchase_date || '-'}</b></div>
          <div><span class="text-slate-500">${t('assetWarranty')}:</span> <b>${a.warranty_expiry || '-'}</b></div>
        </div>
        <div class="p-3 rounded-xl bg-blue-50 border border-blue-200 text-xs">
          <div class="font-bold text-blue-800 mb-1">📋 ${km ? 'ព័ត៌មានបច្ចេកទេស & ការត្រួតពិនិត្យ' : 'Specs & Inspection'}</div>
          <div class="text-slate-700">${escapeHtml(km ? guide.specsKm : guide.specsEn)}</div>
          <div class="text-slate-500 mt-1">🔍 ${escapeHtml(km ? guide.inspectionKm : guide.inspectionEn)}</div>
        </div>
        <div class="flex flex-wrap gap-2 pt-2 border-t">
          <button onclick="viewAsset(${a.id})" class="btn btn-primary btn-sm">👁️ ${t('view')}</button>
          <button onclick="openAssetForm(${a.id})" class="btn btn-secondary btn-sm">✏️ ${t('edit')}</button>
          <button onclick="printAssetTagPDF(${a.id})" class="btn btn-secondary btn-sm">🏷️ QR Tag</button>
          ${a.status === 'in_stock' ? `<button onclick="openIssueModal(${a.id})" class="btn btn-success btn-sm">📤 ${t('assetIssue')}</button>` : ''}
          ${a.status === 'in_use' ? `<button onclick="openTransferModal(${a.id})" class="btn btn-warning btn-sm">🔄 ${t('assetTransfer')}</button>` : ''}
        </div>
      </div>
    `;
  } else {
    const i = DB.inventory.find(x => x.id === _qsSelected.id);
    if (!i) return;
    det.innerHTML = `
      <div class="space-y-4">
        <div class="flex items-start justify-between gap-3">
          <div>
            <div class="font-mono text-xs font-bold text-emerald-700">${escapeHtml(i.code)}</div>
            <h3 class="text-lg font-bold">${escapeHtml(locName(i))}</h3>
            <div class="text-xs text-slate-500">${escapeHtml(getCatalogLabel(INVENTORY_CATEGORIES, i.category))}</div>
          </div>
          <span class="badge ${i.quantity <= 0 ? 'badge-red' : i.quantity <= i.min_stock ? 'badge-yellow' : 'badge-green'}">${i.quantity} ${escapeHtml(i.unit || '')}</span>
        </div>
        <div class="grid grid-cols-2 gap-2.5 text-xs bg-white p-3 rounded-xl border">
          <div><span class="text-slate-500">${t('invQty')}:</span> <b>${i.quantity}</b></div>
          <div><span class="text-slate-500">${t('invMin')} / ${t('invMax')}:</span> <b>${i.min_stock} / ${i.max_stock}</b></div>
          <div><span class="text-slate-500">${t('invPrice')}:</span> <b>$${Number(i.unit_price || 0).toFixed(2)}</b></div>
          <div><span class="text-slate-500">${t('totalValue')}:</span> <b class="text-emerald-700">$${((Number(i.quantity)||0) * (Number(i.unit_price)||0)).toFixed(2)}</b></div>
          <div><span class="text-slate-500">${t('location')}:</span> <b>${escapeHtml(i.location_name || '-')}</b></div>
        </div>
        <div class="flex gap-2 pt-2 border-t">
          <button onclick="closeModal();showPage('inventory')" class="btn btn-primary btn-sm">📦 ${km ? 'បើកទំព័រស្តុក' : 'Open Inventory'}</button>
          <button onclick="viewStockMovement(${i.id})" class="btn btn-secondary btn-sm">📜 ${t('invMovement')}</button>
        </div>
      </div>
    `;
  }
}

document.addEventListener('keydown', function(e) {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
    if (!currentUser) return;
    e.preventDefault();
    openQuickAssetSearch();
  }
});

function printAssetTagPDF(assetId) {
  const a = DB.assets.find(x => x.id === assetId);
  if (!a) return;
  const qrText = encodeURIComponent(`${a.asset_id} | ${a.item_name} | Plate:${a.plate_no || 'N/A'} | SN:${a.serial_number || 'N/A'} | Holder:${a.current_holder_name || 'Stock'}`);
  const qrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=160x160&data=${qrText}`;
  const w = window.open('', '_blank');
  if (!w) return toast('❌ Popup blocked', 'error');
  w.document.write(`
    <!DOCTYPE html><html lang="km"><head><meta charset="UTF-8"><title>Asset Tag - ${escapeHtml(a.asset_id)}</title>
    <link href="https://fonts.googleapis.com/css2?family=Kantumruy+Pro:wght@600;700&display=swap" rel="stylesheet">
    <style>
      body { font-family: 'Kantumruy Pro', sans-serif; display:flex; flex-direction:column; align-items:center; justify-content:center; min-height:100vh; margin:0; background:#f8fafc; }
      .tag { width: 340px; border: 2px solid #0f172a; border-radius: 12px; padding: 14px; background: #fff; display:flex; gap:12px; align-items:center; }
      .qr { width: 96px; height: 96px; border: 1px solid #cbd5e1; border-radius: 8px; }
      .meta { flex:1; min-width:0; font-size:11px; line-height:1.5; }
      .code { font-family: monospace; font-size: 15px; font-weight: 700; color: #1d4ed8; }
      @media print { .no-print { display:none; } body { background:#fff; } }
    </style></head><body>
      <div class="tag">
        <img class="qr" src="${qrUrl}" alt="QR">
        <div class="meta">
          <div style="font-size:10px;color:#64748b;font-weight:700;">${escapeHtml(DB.settings.companyNameEn || 'SOKAN TRANSPORT')}</div>
          <div class="code">${escapeHtml(a.asset_id)}</div>
          <div style="font-weight:700;font-size:12px;">${escapeHtml(a.item_name)}</div>
          ${a.plate_no ? `<div>Plate: <b style="color:#b45309;font-family:monospace;">${escapeHtml(a.plate_no)}</b></div>` : ''}
          <div>S/N: <b>${escapeHtml(a.serial_number || '-')}</b></div>
          <div>Loc: <b>${escapeHtml(a.location_name || '-')}</b></div>
        </div>
      </div>
      <div class="no-print" style="margin-top:16px;display:flex;gap:8px;">
        <button onclick="window.print()" style="padding:10px 20px;background:#1d4ed8;color:#fff;border:none;border-radius:8px;cursor:pointer;font-weight:600;">🖨️ Print Tag</button>
        <button onclick="window.close()" style="padding:10px 20px;background:#64748b;color:#fff;border:none;border-radius:8px;cursor:pointer;">Close</button>
      </div>
    </body></html>
  `);
  w.document.close();
}

// =====================================================
// MODULE D: IN-APP REPORT PREVIEW MODAL
// =====================================================
function previewReport(reportId) {
  const range = getReportPeriodRange();
  const km = currentLang === 'km';
  const specialData = {
    stockBalance: () => ({
      titleKm: 'របាយការណ៍សមតុល្យស្តុក', titleEn: 'Stock Balance',
      stats: [{ label: t('invTotalItems'), value: DB.inventory.length, color: '#1e40af' }, { label: t('invValue'), value: '$' + DB.inventory.reduce((s,i)=>s+(i.quantity*i.unit_price),0).toFixed(2), color: '#16a34a' }],
      headers: [t('code'), t('name'), t('invQty'), t('invMin'), t('invPrice'), t('totalValue'), t('location')],
      rows: DB.inventory.map(i => [i.code, locName(i), i.quantity, i.min_stock, '$' + Number(i.unit_price||0).toFixed(2), '$' + (i.quantity*Number(i.unit_price||0)).toFixed(2), i.location_name || '-'])
    }),
    assetRegister: () => ({
      titleKm: 'របាយការណ៍បញ្ជីសម្ភារៈ', titleEn: 'Asset Register',
      stats: [{ label: t('dashTotalAssets'), value: DB.assets.length, color: '#1e40af' }, { label: t('totalValue'), value: '$' + DB.assets.reduce((s,a)=>s+(Number(a.purchase_price)||0),0).toFixed(2), color: '#7c3aed' }],
      headers: [t('assetCode'), t('assetName'), t('assetCategory'), t('assetSerial'), t('assetPurchasePrice'), t('status'), t('location')],
      rows: DB.assets.map(a => [a.asset_id, a.item_name, a.category_name || '-', a.serial_number || '-', '$' + Number(a.purchase_price||0).toFixed(2), locAssetStatus(a.status), a.location_name || '-'])
    }),
    assetByEmployee: () => ({
      titleKm: 'សម្ភារៈតាមបុគ្គលិក', titleEn: 'Asset by Employee',
      stats: [{ label: t('employee'), value: DB.employees.length, color: '#1e40af' }],
      headers: [t('employee'), t('department'), t('invQty'), t('assetCode')],
      rows: DB.employees.map(emp => { const list = DB.assets.filter(a => a.current_holder_id === emp.id); return list.length ? [emp.full_name, getDeptName(emp.department_id), list.length, list.map(x=>x.asset_id).join(', ')] : null; }).filter(Boolean)
    }),
    assetByDepartment: () => ({
      titleKm: 'សម្ភារៈតាមផ្នែក', titleEn: 'Asset by Department',
      stats: [{ label: t('department'), value: DB.departments.length, color: '#1e40af' }],
      headers: [t('department'), t('code'), t('assets')],
      rows: DB.departments.map(d => { const emps = DB.employees.filter(e=>e.department_id===d.id); const cnt = DB.assets.filter(a=>emps.some(e=>e.id===a.current_holder_id)).length; return cnt ? [locName(d), d.code, cnt] : null; }).filter(Boolean)
    }),
    assetByLocation: () => ({
      titleKm: 'សម្ភារៈតាមទីតាំង', titleEn: 'Asset by Location',
      stats: [{ label: t('location'), value: DB.assetLocations.length, color: '#1e40af' }],
      headers: [t('location'), t('code'), t('invQty'), t('totalValue')],
      rows: DB.assetLocations.map(l => { const list = DB.assets.filter(a=>a.location_id===l.id); return list.length ? [locName(l), l.code, list.length, '$' + list.reduce((s,a)=>s+(Number(a.purchase_price)||0),0).toFixed(2)] : null; }).filter(Boolean)
    }),
    stockMovement: () => ({
      titleKm: 'ចលនាចេញ-ចូលស្តុក', titleEn: 'Stock Movement',
      stats: [{ label: t('invMovement'), value: (DB.inventoryMovements||[]).length, color: '#1e40af' }],
      headers: [t('date'), t('code'), t('name'), t('invMovementType'), t('invQty'), 'Balance', t('invReference')],
      rows: (DB.inventoryMovements||[]).map(m => [String(m.created_at||'').slice(0,10), m.code, m.name || '-', getCatalogLabel(STOCK_MOVEMENT_TYPES, m.type), m.quantity, m.after_qty, m.reference || m.ref || '-'])
    }),
    issueReturn: () => ({
      titleKm: 'ប្រគល់ & ប្រគល់ត្រឡប់សម្ភារៈ', titleEn: 'Issue & Return',
      stats: [{ label: t('assetIssue'), value: (DB.assetIssues||[]).length, color: '#1e40af' }, { label: t('assetReturn'), value: (DB.assetReturns||[]).length, color: '#ca8a04' }],
      headers: [t('category'), t('code'), t('assetName'), t('employee'), t('date')],
      rows: [...(DB.assetIssues||[]).map(i=>[t('assetIssue'),i.code,i.asset_name,i.employee_name,i.issue_date]), ...(DB.assetReturns||[]).map(r=>[t('assetReturn'),r.code,r.asset_name,r.employee_name,r.return_date])]
    }),
    lostDamaged: () => ({
      titleKm: 'សម្ភារៈបាត់ / ខូចខាត', titleEn: 'Lost & Damaged',
      stats: [{ label: t('stLost'), value: (DB.assetLost||[]).length, color: '#dc2626' }, { label: t('stDamaged'), value: (DB.assetDamages||[]).length, color: '#f97316' }],
      headers: [t('category'), t('assetName'), t('employee'), t('date'), 'Cost ($)'],
      rows: [...(DB.assetLost||[]).map(l=>[t('stLost'),l.asset_name,l.employee_name,l.date_lost,l.cost]), ...(DB.assetDamages||[]).map(d=>[t('stDamaged'),d.asset_name,d.user_name,d.damage_date,d.repair_cost])]
    }),
    repairCost: () => ({
      titleKm: 'ថ្លៃជួសជុលសម្ភារៈ', titleEn: 'Repair Cost',
      stats: [{ label: t('total'), value: (DB.assetMaintenance||[]).length, color: '#1e40af' }, { label: t('vehCost'), value: '$' + (DB.assetMaintenance||[]).reduce((s,m)=>s+(Number(m.cost)||0),0).toFixed(2), color: '#dc2626' }],
      headers: [t('assetCode'), t('assetName'), t('vehProblem'), 'Technician', t('vehCost'), t('date')],
      rows: (DB.assetMaintenance||[]).map(m => [m.asset_code, m.asset_name, m.problem, m.technician || '-', '$' + Number(m.cost||0).toFixed(2), m.repair_date || '-'])
    }),
    warrantyExpiry: () => ({
      titleKm: 'ការធានាសម្ភារៈផុតកំណត់', titleEn: 'Warranty Expiry',
      stats: [{ label: t('total'), value: DB.assets.filter(a=>a.warranty_expiry).length, color: '#1e40af' }],
      headers: [t('assetCode'), t('assetName'), t('assetSerial'), t('assetWarranty'), t('leaveDays')],
      rows: DB.assets.filter(a=>a.warranty_expiry).map(a => { const d = Math.ceil((new Date(a.warranty_expiry)-new Date())/86400000); return [a.asset_id, a.item_name, a.serial_number||'-', a.warranty_expiry, d<0?t('stExpired'):`${d}d`]; })
    }),
    stockCount: () => ({
      titleKm: 'រាប់ផ្ទៀងផ្ទាត់ស្តុក', titleEn: 'Physical Stock Count',
      stats: [{ label: t('total'), value: (DB.assetStockCounts||[]).length, color: '#1e40af' }],
      headers: [t('code'), t('name'), 'System', 'Physical', 'Variance', t('date')],
      rows: (DB.assetStockCounts||[]).map(c => [c.item_code, c.item_name, c.system_qty, c.physical_qty, c.physical_qty - c.system_qty, c.count_date])
    }),
    disposal: () => ({
      titleKm: 'បោះបង់សម្ភារៈ', titleEn: 'Asset Disposal',
      stats: [{ label: t('total'), value: (DB.assetDisposals||[]).length, color: '#1e40af' }],
      headers: [t('assetCode'), t('assetName'), t('assetPurchasePrice'), t('date'), t('leaveReason')],
      rows: (DB.assetDisposals||[]).map(d => [d.asset_code, d.asset_name, '$' + Number(d.purchase_value||0).toFixed(2), d.disposal_date, d.reason || '-'])
    }),
    monthlyInventory: () => ({
      titleKm: 'វាយតម្លៃស្តុកតាមគ្រា', titleEn: 'Period Inventory Valuation',
      stats: [{ label: t('invTotalItems'), value: DB.inventory.length, color: '#1e40af' }, { label: t('invValue'), value: '$' + DB.inventory.reduce((s,i)=>s+(i.quantity*i.unit_price),0).toFixed(2), color: '#16a34a' }],
      headers: [t('code'), t('name'), t('invQty'), t('invPrice'), t('totalValue')],
      rows: DB.inventory.map(i => [i.code, locName(i), i.quantity, '$' + Number(i.unit_price||0).toFixed(2), '$' + (i.quantity*Number(i.unit_price||0)).toFixed(2)])
    })
  };

  let rep = specialData[reportId]?.();
  if (!rep) {
    // Trigger runReport builders capture cleanly via silent helper if needed
    const empRows = getFilteredReportEmployees();
    const fallbacks = {
      empMaster: () => ({ titleKm: `បញ្ជីបុគ្គលិក (${range.labelKm})`, titleEn: 'Employee Master', stats: [{ label: 'សរុប', value: empRows.length, color: '#1e40af' }], headers: ['អត្តលេខ','ឈ្មោះ','ផ្នែក','តំណែង','ស្ថានភាព'], rows: empRows.map(e=>[e.employee_id||e.code,e.full_name,getDeptName(e.department_id),getPosName(e.position_id),e.status]) }),
      nssfTax: () => ({ titleKm: `ប.ស.ស & ពន្ធ (${range.labelKm})`, titleEn: 'NSSF & Tax', stats: [{ label: 'មាន ប.ស.ស', value: empRows.filter(hasEmpNssf).length, color: '#0891b2' }, { label: 'ប្រកាសពន្ធ', value: empRows.filter(hasEmpTax).length, color: '#d97706' }], headers: ['កូដ','ឈ្មោះ','ប.ស.ស','លេខ ប.ស.ស','ប្រកាសពន្ធ','TIN'], rows: empRows.map(e=>[e.code,e.full_name,hasEmpNssf(e)?'មាន':'គ្មាន',getEmpNssfNo(e)||'-',hasEmpTax(e)?'មាន':'គ្មាន',e.tax_tin||'-']) }),
      orgStructure: () => ({ titleKm: 'រចនាសម្ព័ន្ធ & តំណែង', titleEn: 'Organization', stats: [{ label: 'ផ្នែក', value: DB.departments.length, color: '#7c3aed' }], headers: ['ផ្នែក','សាខា','បុគ្គលិក','មុខតំណែង'], rows: DB.departments.map(d=>[locName(d),locName(DB.branches.find(b=>b.id===d.branch_id))||'-',DB.employees.filter(e=>e.department_id===d.id).length,DB.positions.filter(p=>p.department_id===d.id).length]) }),
      attendanceRep: () => { const r=(DB.attendance||[]).filter(a=>inReportPeriod(a.work_date,'period')); return { titleKm: `វត្តមាន (${range.labelKm})`, titleEn: 'Attendance', stats: [{ label: 'សរុប', value: r.length, color: '#059669' }], headers: ['ថ្ងៃ','បុគ្គលិក','ចូល','ចេញ','ស្ថានភាព'], rows: r.map(a=>[a.work_date,getEmpName(a.employee_id),a.check_in||'-',a.check_out||'-',a.status]) }; },
      leaveRep: () => { const r=(DB.leaves||[]).filter(l=>inReportPeriod(l.start_date||l.created_at,'period')); return { titleKm: `សុំច្បាប់ (${range.labelKm})`, titleEn: 'Leave Requests', stats: [{ label: 'សរុប', value: r.length, color: '#d97706' }], headers: ['កូដ','បុគ្គលិក','ចាប់ពី','ដល់','ថ្ងៃ','ស្ថានភាព'], rows: r.map(l=>[l.code,getEmpName(l.employee_id),l.start_date,l.end_date,l.total_days,l.status]) }; },
      payrollRep: () => { const r=(DB.payrolls||[]).filter(p=>inReportPeriod(`${p.period_year}-${String(p.period_month).padStart(2,'0')}-15`,'period')); return { titleKm: `ប្រាក់បៀវត្សរ៍ (${range.labelKm})`, titleEn: 'Payroll', stats: [{ label: 'ប្រាក់សុទ្ធសរុប', value: '$'+r.reduce((s,p)=>s+(+p.net_salary||0),0).toFixed(2), color: '#16a34a' }], headers: ['ខែ/ឆ្នាំ','បុគ្គលិក','គោល','ប.ស.ស','ពន្ធ','សុទ្ធ'], rows: r.map(p=>[`${p.period_month}/${p.period_year}`,getEmpName(p.employee_id),p.base_salary,p.nssf_employee,p.tax_amount,p.net_salary]) }; },
      deductionsRep: () => { const r=(DB.employeeDeductions||[]).filter(d=>inReportPeriod(d.incident_date||d.created_at,'period')); const lost=r.filter(d=>d.incident_type==='lost').length; const dmg=r.filter(d=>d.incident_type==='damaged').length; const tot=r.reduce((s,d)=>s+(+d.deduction_amount||0),0); const actMo=r.filter(d=>d.status==='deducting').reduce((s,d)=>s+(+d.monthly_deduction||0),0); return { titleKm: `របាយការណ៍កាត់លុយបុគ្គលិក (${range.labelKm})`, titleEn: `Salary Deductions - ${range.labelEn}`, stats: [{ label: 'ករណីសរុប', value: r.length, color: '#1e40af' }, { label: 'បាត់ / ខូច', value: `${lost} / ${dmg}`, color: '#ea580c' }, { label: 'កាត់សរុប ($)', value: '$'+tot.toFixed(2), color: '#dc2626' }, { label: 'កាត់/ខែសកម្ម ($)', value: '$'+actMo.toFixed(2), color: '#7c3aed' }], headers: ['កូដ','បុគ្គលិក','ស្លាកលេខ','សម្ភារៈ','ប្រភេទ','ប្រើប្រាស់','តម្លៃដើម ($)','អត្រា','កាត់សរុប ($)','កាត់/ខែ ($)','ស្ថានភាព','ថ្ងៃកើតហេតុ'], rows: r.map(d=>[d.code,d.employee_name,d.plate_no||'-',d.asset_name,d.incident_type==='lost'?'ធ្វើបាត់':'ធ្វើខូច',`${d.usage_months||0} ខែ`,(+d.original_price||0).toFixed(2),`${+d.charge_percent||0}%`,(+d.deduction_amount||0).toFixed(2),(+d.monthly_deduction||0).toFixed(2),d.status==='settled'?'ទូទាត់រួច':d.status==='deducting'?'កំពុងកាត់':d.status,d.incident_date||'-']) }; },
      contractsRep: () => { const r=(DB.contracts||[]).filter(c=>inReportPeriod(c.start_date||c.created_at,'asof')); return { titleKm: 'កិច្ចសន្យា', titleEn: 'Contracts', stats: [{ label: 'សរុប', value: r.length, color: '#4f46e5' }], headers: ['កូដ','ចំណងជើង','ភាគី','ចាប់ផ្ដើម','បញ្ចប់','ស្ថានភាព'], rows: r.map(c=>[c.code,c.title,c.party||'-',c.start_date||'-',c.end_date||'-',c.status]) }; },
      documentsRep: () => { const r=(DB.documents||[]).filter(d=>inReportPeriod(d.uploaded_at||d.created_at,'period')); return { titleKm: 'ឯកសារ', titleEn: 'Documents', stats: [{ label: 'សរុប', value: r.length, color: '#64748b' }], headers: ['កូដ','ចំណងជើង','ឯកសារ','ប្រភេទ'], rows: r.map(d=>[d.code,d.title,d.file_name||'-',d.category||'-']) }; },
      vehiclesRep: () => { const r=(DB.vehicles||[]).filter(v=>inReportPeriod(v.maintenance_date,'period')); return { titleKm: 'រថយន្ត & ជួសជុល', titleEn: 'Vehicles', stats: [{ label: 'សរុប', value: r.length, color: '#ea580c' }], headers: ['ស្លាកលេខ','អ្នកបើក','ថ្ងៃ','ថ្លៃ ($)'], rows: r.map(v=>[v.plate_no,v.driver_name||'-',v.maintenance_date||'-',v.cost||0]) }; },
      suppliersRep: () => ({ titleKm: 'អ្នកផ្គត់ផ្គង់', titleEn: 'Suppliers', stats: [{ label: 'សរុប', value: DB.suppliers.length, color: '#0d9488' }], headers: ['កូដ','ឈ្មោះ','ទូរស័ព្ទ','អាសយដ្ឋាន'], rows: DB.suppliers.map(s=>[s.code,locName(s),s.phone||'-',s.address||'-']) }),
      purchaseOrdersRep: () => { const r=(DB.purchaseOrders||[]).filter(p=>inReportPeriod(p.created_at||p.expected_date,'period')); return { titleKm: 'ការបញ្ជាទិញ PO', titleEn: 'Purchase Orders', stats: [{ label: 'សរុប', value: r.length, color: '#7c2d12' }], headers: ['លេខ PO','អ្នកផ្គត់ផ្គង់','ចំនួន','ទឹកប្រាក់ ($)'], rows: r.map(p=>[p.code,getSupName(p.supplier_id),p.items||0,p.total||0]) }; },
      budgetVsActual: () => { const ov = computeOverallBudgetStats(); return { titleKm: 'ថវិកា vs ចំណាយជាក់ស្ដែង', titleEn: 'Budget vs Actual', stats: [{ label: 'ថវិកា', value: '$'+ov.totalAllocated.toFixed(2), color: '#1e40af' }, { label: 'ចំណាយ', value: '$'+ov.totalSpent.toFixed(2), color: '#d97706' }], headers: ['កូដ','ផែនការ','ថវិកា ($)','ចំណាយ ($)','នៅសល់ ($)','%'], rows: (DB.budgets||[]).map(b=>{const s=computeBudgetActualBreakdown(b);return [b.code,b.title,s.allocated.toFixed(2),s.spent.toFixed(2),s.remaining.toFixed(2),s.pct.toFixed(1)+'%'];}) }; },
      autoAlertsRep: () => { const al = generateAutoNotifications(); return { titleKm: 'ការជូនដំណឹង និងហានិភ័យ', titleEn: 'Active Alerts', stats: [{ label: 'សរុប', value: al.length, color: '#dc2626' }], headers: ['កម្រិត','ប្រភេទ','ចំណងជើង','ព័ត៌មាន'], rows: al.map(a=>[a.severity.toUpperCase(),a.category,a.title,a.desc]) }; },
      auditLogsRep: () => { const r=(DB.auditLogs||[]).filter(a=>inReportPeriod(a.created_at,'period')); return { titleKm: 'សវនកម្មប្រព័ន្ធ', titleEn: 'Audit Logs', stats: [{ label: 'សរុប', value: r.length, color: '#334155' }], headers: ['ថ្ងៃ','អ្នកប្រើ','ផ្នែក','សកម្មភាព'], rows: r.slice(0,200).map(a=>[String(a.created_at||'').slice(0,19),getUserName(a.user_id)||'-',a.module,a.action]) }; }
    };
    rep = fallbacks[reportId]?.();
  }
  if (!rep) return toast('❌ ' + t('empNoData'), 'error');

  document.getElementById('modalContainer').classList.add('modal-xl');
  document.getElementById('modalContainer').classList.remove('modal-lg', 'modal-md');
  document.getElementById('modalTitle').textContent = `👁️ ${km ? rep.titleKm : rep.titleEn}`;
  document.getElementById('modalBody').innerHTML = `
    <div class="space-y-4">
      <div class="grid grid-cols-2 md:grid-cols-4 gap-3">
        ${(rep.stats || []).map(s => `<div class="p-3 rounded-xl bg-slate-50 border text-center"><div class="text-lg font-bold font-mono-num" style="color:${s.color||'#1d4ed8'}">${escapeHtml(String(s.value))}</div><div class="text-xs text-slate-500">${escapeHtml(String(s.label))}</div></div>`).join('')}
      </div>
      <div class="overflow-x-auto max-h-[55vh] border rounded-xl">
        <table class="w-full text-xs">
          <thead class="sticky top-0 bg-slate-100"><tr>${rep.headers.map(h => `<th class="p-2.5 text-left">${escapeHtml(String(h))}</th>`).join('')}</tr></thead>
          <tbody>
            ${rep.rows.length ? rep.rows.slice(0, 200).map(row => `<tr class="border-b hover:bg-slate-50">${row.map(c => `<td class="p-2">${escapeHtml(String(c ?? '-'))}</td>`).join('')}</tr>`).join('') : `<tr><td colspan="${rep.headers.length}" class="text-center py-8 text-slate-400">${t('empNoData')}</td></tr>`}
          </tbody>
        </table>
      </div>
      <div class="flex justify-between items-center pt-3 border-t">
        <span class="text-xs text-slate-500">${km ? 'បង្ហាញទិន្នន័យជាក់ស្ដែងសរុប' : 'Live verified rows'}: <b>${rep.rows.length}</b></span>
        <div class="flex gap-2">
          <button onclick="runReport('${reportId}', 'excel')" class="btn btn-success btn-sm">📊 ${km ? 'ទាញយក Excel' : 'Download Excel'}</button>
          <button onclick="runReport('${reportId}', 'pdf')" class="btn btn-primary btn-sm">📕 ${km ? 'បោះពុម្ព PDF' : 'Print PDF'}</button>
          <button onclick="closeModal()" class="btn btn-secondary btn-sm">${t('close')}</button>
        </div>
      </div>
    </div>
  `;
  openModal();
}

// =====================================================
// MODULE E: ASSET REPAIRS / LOST-DAMAGED / DISPOSAL / STOCK COUNT FORMS
// =====================================================
function openAssetRepairModal() {
  const km = currentLang === 'km';
  document.getElementById('modalContainer').classList.add('modal-md');
  document.getElementById('modalTitle').textContent = `🔧 ${km ? 'កត់ត្រាការជួសជុលសម្ភារៈ' : 'Record Asset Repair'}`;
  document.getElementById('modalBody').innerHTML = `
    <form onsubmit="saveAssetRepair(event)" class="space-y-3">
      <div><label class="text-sm font-medium">${t('assetName')} *</label><select id="rep_asset" class="input" required><option value="">${t('selectPrompt')}</option>${DB.assets.map(a=>`<option value="${a.id}">${escapeHtml(a.asset_id)} - ${escapeHtml(a.item_name)}</option>`).join('')}</select></div>
      <div><label class="text-sm font-medium">${t('vehProblem')} *</label><input id="rep_problem" class="input" required></div>
      <div class="grid grid-cols-2 gap-3">
        <div><label class="text-sm font-medium">${km ? 'ជាង / ហាងជួសជុល' : 'Technician'}</label><input id="rep_tech" class="input"></div>
        <div><label class="text-sm font-medium">${km ? 'ថ្លៃជួសជុល ($)' : 'Cost ($)'}</label><input id="rep_cost" type="number" step="0.01" min="0" class="input" value="0"></div>
      </div>
      <div><label class="text-sm font-medium">${t('date')}</label><input id="rep_date" type="date" class="input" value="${new Date().toISOString().split('T')[0]}"></div>
      <div class="flex justify-end gap-2 pt-3 border-t"><button type="button" onclick="closeModal()" class="btn btn-secondary">${t('cancel')}</button><button type="submit" class="btn btn-primary">💾 ${t('save')}</button></div>
    </form>
  `;
  openModal();
}

function saveAssetRepair(e) {
  e.preventDefault();
  const asset = DB.assets.find(a => a.id === +document.getElementById('rep_asset').value);
  if (!asset) return;
  const cost = +document.getElementById('rep_cost').value || 0;
  const prob = document.getElementById('rep_problem').value.trim();
  const tech = document.getElementById('rep_tech').value.trim();
  const date = document.getElementById('rep_date').value;
  DB.assetMaintenance.push({ id: DB.nextId.maintenance++, asset_id: asset.id, asset_code: asset.asset_id, asset_name: asset.item_name, problem: prob, technician: tech, cost, repair_date: date, status: 'in_repair', created_at: new Date().toISOString() });
  asset.status = 'under_repair';
  asset.condition = 'under_repair';
  DB.assetHistory.push({ id: DB.assetHistory.length + 1, asset_id: asset.id, action: 'repaired', description: `Repair started: ${prob} ($${cost})`, user_id: currentUser?.id, created_at: new Date().toISOString() });
  saveDB(); closeModal(); renderAssetIssues(); switchIssueTab('repairs'); toast('✅ ' + t('savedMsg'));
}

function completeAssetRepair(repairId) {
  const m = DB.assetMaintenance.find(x => x.id === repairId);
  if (!m) return;
  m.status = 'completed';
  const a = DB.assets.find(x => x.id === m.asset_id);
  if (a) { a.status = a.current_holder_id ? 'in_use' : 'in_stock'; a.condition = 'good'; }
  saveDB(); renderAssetIssues(); switchIssueTab('repairs'); toast('✅ ' + t('updatedMsg'));
}

function openAssetIncidentModal() {
  const km = currentLang === 'km';
  document.getElementById('modalContainer').classList.add('modal-md');
  document.getElementById('modalTitle').textContent = `⚠️ ${km ? 'រាយការណ៍សម្ភារៈបាត់ ឬខូចខាត' : 'Report Lost / Damaged Asset'}`;
  document.getElementById('modalBody').innerHTML = `
    <form onsubmit="saveAssetIncident(event)" class="space-y-3">
      <div><label class="text-sm font-medium">${km ? 'ប្រភេទ' : 'Type'}</label><select id="inc_type" class="input"><option value="lost">${t('stLost')}</option><option value="damaged">${t('stDamaged')}</option></select></div>
      <div><label class="text-sm font-medium">${t('assetName')} *</label><select id="inc_asset" class="input" required><option value="">${t('selectPrompt')}</option>${DB.assets.map(a=>`<option value="${a.id}">${escapeHtml(a.asset_id)} - ${escapeHtml(a.item_name)}</option>`).join('')}</select></div>
      <div class="grid grid-cols-2 gap-3">
        <div><label class="text-sm font-medium">${t('date')}</label><input id="inc_date" type="date" class="input" value="${new Date().toISOString().split('T')[0]}"></div>
        <div><label class="text-sm font-medium">${km ? 'តម្លៃប៉ាន់ស្មាន ($)' : 'Est. Cost ($)'}</label><input id="inc_cost" type="number" step="0.01" min="0" class="input" value="0"></div>
      </div>
      <div><label class="text-sm font-medium">${t('notes')} *</label><textarea id="inc_desc" rows="2" class="input" required></textarea></div>
      <div class="flex justify-end gap-2 pt-3 border-t"><button type="button" onclick="closeModal()" class="btn btn-secondary">${t('cancel')}</button><button type="submit" class="btn btn-danger">💾 ${t('save')}</button></div>
    </form>
  `;
  openModal();
}

function saveAssetIncident(e) {
  e.preventDefault();
  const type = document.getElementById('inc_type').value;
  const asset = DB.assets.find(a => a.id === +document.getElementById('inc_asset').value);
  if (!asset) return;
  const date = document.getElementById('inc_date').value;
  const cost = +document.getElementById('inc_cost').value || Number(asset.purchase_price || 0);
  const desc = document.getElementById('inc_desc').value.trim();
  if (type === 'lost') {
    DB.assetLost.push({ id: DB.nextId.lost++, asset_id: asset.id, asset_code: asset.asset_id, asset_name: asset.item_name, employee_id: asset.current_holder_id, employee_name: asset.current_holder_name || '-', date_lost: date, description: desc, cost });
    asset.status = 'lost'; asset.condition = 'lost';
  } else {
    DB.assetDamages.push({ id: DB.nextId.damage++, asset_id: asset.id, asset_code: asset.asset_id, asset_name: asset.item_name, user_id: asset.current_holder_id, user_name: asset.current_holder_name || '-', damage_date: date, description: desc, repair_cost: cost });
    asset.status = 'damaged'; asset.condition = 'damaged';
  }
  DB.assetHistory.push({ id: DB.assetHistory.length + 1, asset_id: asset.id, action: type, description: desc, user_id: currentUser?.id, created_at: new Date().toISOString() });
  saveDB(); closeModal(); renderAssetIssues(); switchIssueTab('incidents'); toast('✅ ' + t('savedMsg'));
}

function openAssetDisposalModal() {
  const km = currentLang === 'km';
  document.getElementById('modalContainer').classList.add('modal-md');
  document.getElementById('modalTitle').textContent = `🗑️ ${km ? 'បោះបង់សម្ភារៈឈប់ប្រើប្រាស់' : 'Dispose Asset'}`;
  document.getElementById('modalBody').innerHTML = `
    <form onsubmit="saveAssetDisposal(event)" class="space-y-3">
      <div><label class="text-sm font-medium">${t('assetName')} *</label><select id="disp_asset" class="input" required><option value="">${t('selectPrompt')}</option>${DB.assets.filter(a=>a.status!=='disposed').map(a=>`<option value="${a.id}">${escapeHtml(a.asset_id)} - ${escapeHtml(a.item_name)}</option>`).join('')}</select></div>
      <div class="grid grid-cols-2 gap-3">
        <div><label class="text-sm font-medium">${km ? 'វិធីសាស្ត្របោះបង់' : 'Disposal Method'}</label><input id="disp_method" class="input" value="${km ? 'លក់អេតចាយ / បោះបង់' : 'Scrap / Write-off'}"></div>
        <div><label class="text-sm font-medium">${km ? 'តម្លៃទទួលបាន ($)' : 'Salvage Value ($)'}</label><input id="disp_val" type="number" step="0.01" min="0" class="input" value="0"></div>
      </div>
      <div><label class="text-sm font-medium">${t('date')}</label><input id="disp_date" type="date" class="input" value="${new Date().toISOString().split('T')[0]}"></div>
      <div><label class="text-sm font-medium">${t('leaveReason')} *</label><input id="disp_reason" class="input" required></div>
      <div class="flex justify-end gap-2 pt-3 border-t"><button type="button" onclick="closeModal()" class="btn btn-secondary">${t('cancel')}</button><button type="submit" class="btn btn-danger">💾 ${t('save')}</button></div>
    </form>
  `;
  openModal();
}

function saveAssetDisposal(e) {
  e.preventDefault();
  const asset = DB.assets.find(a => a.id === +document.getElementById('disp_asset').value);
  if (!asset) return;
  const reason = document.getElementById('disp_reason').value.trim();
  DB.assetDisposals.push({ id: DB.nextId.disposal++, asset_id: asset.id, asset_code: asset.asset_id, asset_name: asset.item_name, purchase_value: Number(asset.purchase_price || 0), disposal_value: +document.getElementById('disp_val').value || 0, disposal_method: document.getElementById('disp_method').value.trim(), disposal_date: document.getElementById('disp_date').value, reason });
  asset.status = 'disposed'; asset.condition = 'disposed'; asset.current_holder_id = null; asset.current_holder_name = null;
  DB.assetHistory.push({ id: DB.assetHistory.length + 1, asset_id: asset.id, action: 'disposed', description: reason, user_id: currentUser?.id, created_at: new Date().toISOString() });
  saveDB(); closeModal(); renderAssetIssues(); switchIssueTab('disposals'); toast('✅ ' + t('savedMsg'));
}

function openStockCountModal() {
  const km = currentLang === 'km';
  document.getElementById('modalContainer').classList.add('modal-md');
  document.getElementById('modalTitle').textContent = `🔢 ${km ? 'រាប់ផ្ទៀងផ្ទាត់ស្តុកទំនិញ' : 'Physical Stock Count'}`;
  document.getElementById('modalBody').innerHTML = `
    <form onsubmit="saveStockCount(event)" class="space-y-3">
      <div><label class="text-sm font-medium">${t('name')} *</label><select id="sc_item" class="input" required onchange="document.getElementById('sc_sys').value=(DB.inventory.find(x=>x.id==+this.value)?.quantity??0)"><option value="">${t('selectPrompt')}</option>${DB.inventory.map(i=>`<option value="${i.id}">${escapeHtml(i.code)} - ${escapeHtml(locName(i))} (${i.quantity})</option>`).join('')}</select></div>
      <div class="grid grid-cols-2 gap-3">
        <div><label class="text-sm font-medium">System Qty</label><input id="sc_sys" type="number" class="input bg-slate-100" readonly></div>
        <div><label class="text-sm font-medium">Physical Qty *</label><input id="sc_phys" type="number" min="0" class="input" required></div>
      </div>
      <div><label class="text-sm font-medium">${t('date')}</label><input id="sc_date" type="date" class="input" value="${new Date().toISOString().split('T')[0]}"></div>
      <div><label class="text-sm font-medium">${t('leaveReason')}</label><input id="sc_reason" class="input" placeholder="${km ? 'មូលហេតុប្រសិនបើខុសគ្នា...' : 'Variance reason if any...'}"></div>
      <div class="flex justify-end gap-2 pt-3 border-t"><button type="button" onclick="closeModal()" class="btn btn-secondary">${t('cancel')}</button><button type="submit" class="btn btn-primary">💾 ${t('save')}</button></div>
    </form>
  `;
  openModal();
}

function saveStockCount(e) {
  e.preventDefault();
  const inv = DB.inventory.find(i => i.id === +document.getElementById('sc_item').value);
  if (!inv) return;
  const sysQty = Number(inv.quantity) || 0;
  const physQty = +document.getElementById('sc_phys').value || 0;
  DB.assetStockCounts.push({ id: DB.nextId.stockCount++, item_id: inv.id, item_code: inv.code, item_name: locName(inv), system_qty: sysQty, physical_qty: physQty, reason: document.getElementById('sc_reason').value.trim(), count_date: document.getElementById('sc_date').value });
  saveDB(); closeModal(); renderAssetIssues(); switchIssueTab('counts'); toast('✅ ' + t('savedMsg'));
}



// =====================================================
// UNIVERSAL IN-APP PRINT PREVIEW (FIXES BLANK POPUPS / IFRAMES)
// =====================================================
function openInAppPrintPreview(docHtml, titleText) {
  const existing = document.getElementById('inapp-print-overlay');
  if (existing) existing.remove();
  document.getElementById('__direct_print_host__')?.remove();
  document.getElementById('__direct_print_style__')?.remove();

  let title = titleText || 'ឯកសារបោះពុម្ព (Print Preview)';
  const m = String(docHtml || '').match(/<title>([^<]+)<\/title>/i);
  if (m && m[1]) title = m[1];

  const html = String(docHtml || '');

  const iframeBridgeScript =
    '<script>(function(){try{window.print=function(){if(window.parent&&typeof window.parent.__triggerInAppPrint==="function"){window.parent.__triggerInAppPrint();}};}catch(e){}})();</' +
    'script>';
  const iframeHtml = /<\/head>/i.test(html)
    ? html.replace(/<\/head>/i, iframeBridgeScript + '</head>')
    : iframeBridgeScript + html;

  const overlay = document.createElement('div');
  overlay.id = 'inapp-print-overlay';
  overlay.style.cssText = 'position:fixed;inset:0;z-index:99999;background:rgba(15,23,42,0.55);backdrop-filter:blur(3px);display:flex;align-items:center;justify-content:center;padding:16px;';

  const card = document.createElement('div');
  card.style.cssText = 'width:100%;max-width:1180px;height:92vh;background:#fff;border-radius:12px;overflow:hidden;display:flex;flex-direction:column;box-shadow:0 20px 45px -12px rgba(15,23,42,0.3);border:1px solid #e2e8f0;position:relative;';

  const bar = document.createElement('div');
  bar.style.cssText = 'padding:10px 16px;background:#ffffff;color:#0f172a;border-bottom:1px solid #e2e8f0;display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;';

  const titleEl = document.createElement('div');
  titleEl.style.cssText = 'font-weight:600;font-size:13px;color:#1e293b;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;';
  titleEl.textContent = title;

  const actions = document.createElement('div');
  actions.style.cssText = 'display:flex;align-items:center;gap:8px;flex-wrap:wrap;';

  const btnPrint = document.createElement('button');
  btnPrint.type = 'button';
  btnPrint.textContent = '🖨️ បោះពុម្ព / Save PDF';
  btnPrint.style.cssText = 'padding:7px 14px;background:#1e40af;color:#fff;border:none;border-radius:8px;font-size:12px;font-weight:600;cursor:pointer;';

  const btnClose = document.createElement('button');
  btnClose.type = 'button';
  btnClose.textContent = '✕ បិទ';
  btnClose.style.cssText = 'padding:7px 12px;background:#f1f5f9;color:#334155;border:1px solid #cbd5e1;border-radius:8px;font-size:12px;font-weight:600;cursor:pointer;';

  const iframe = document.createElement('iframe');
  iframe.style.cssText = 'flex:1;width:100%;border:0;background:#ffffff;';
  iframe.srcdoc = iframeHtml;

  const cleanupDirectPrint = () => {
    document.getElementById('__direct_print_host__')?.remove();
    document.getElementById('__direct_print_style__')?.remove();
  };

  const transformMediaBlocks = (css, rulePrefixRe, keepInner) => {
    let out = '';
    let i = 0;
    while (i < css.length) {
      const rest = css.slice(i);
      const m = rest.match(rulePrefixRe);
      if (!m) {
        out += rest;
        break;
      }
      const matchStart = i + m.index;
      out += css.slice(i, matchStart);
      let cursor = matchStart + m[0].length;
      let depth = 1;
      while (cursor < css.length && depth > 0) {
        if (css[cursor] === '{') depth++;
        else if (css[cursor] === '}') depth--;
        cursor++;
      }
      if (keepInner) {
        out += css.slice(matchStart + m[0].length, cursor - 1);
      }
      i = cursor;
    }
    return out;
  };

  const injectDirectPrintHost = () => {
    cleanupDirectPrint();
    const parsed = new DOMParser().parseFromString(html, 'text/html');
    const rawCss = Array.from(parsed.querySelectorAll('style')).map(s => s.textContent || '').join('\n');
    const pageRules = [];
    let bodyCss = rawCss.replace(/@page\s*\{[^}]*\}/gi, (match) => {
      pageRules.push(match);
      return '';
    });
    bodyCss = transformMediaBlocks(bodyCss, /@media\s+screen\s*\{/i, false);
    bodyCss = transformMediaBlocks(bodyCss, /@media\s+print\s*\{/i, true);
    bodyCss = bodyCss
      .replace(/(^|[}\s;])html\s*,\s*body(?=\s*[{,])/gi, '$1#__direct_print_host__')
      .replace(/(^|[}\s;])body(?=\s*[{,])/gi, '$1#__direct_print_host__')
      .replace(/(^|[}\s;])html(?=\s*[{,])/gi, '$1#__direct_print_host__');
    const printStyle = document.createElement('style');
    printStyle.id = '__direct_print_style__';
    printStyle.textContent =
      pageRules.join('\n') + '\n' +
      '#__direct_print_host__ { display:none; } ' +
      '@media print { html, body { width:100% !important; margin:0 !important; padding:0 !important; background:#fff !important; } ' +
      'body > *:not(#__direct_print_host__) { display:none !important; } ' +
      '#__direct_print_host__ { display:block !important; position:static !important; width:100% !important; margin:0 !important; padding:0 !important; background:#fff !important; } ' +
      bodyCss + ' }';
    const host = document.createElement('div');
    host.id = '__direct_print_host__';
    host.innerHTML = parsed.body?.innerHTML || html;
    document.head.appendChild(printStyle);
    document.body.appendChild(host);
    window.addEventListener('afterprint', cleanupDirectPrint, { once: true });
  };

  const closeOverlay = () => {
    cleanupDirectPrint();
    delete window.__triggerInAppPrint;
    overlay.remove();
  };
  btnClose.onclick = closeOverlay;
  overlay.onclick = (e) => { if (e.target === overlay) closeOverlay(); };

  const triggerSmartPrint = () => {
    let beforePrintFired = false;
    const markFired = () => { beforePrintFired = true; };
    window.addEventListener('beforeprint', markFired);
    try { iframe.contentWindow?.addEventListener('beforeprint', markFired); } catch (e) {}

    try {
      iframe.contentWindow.focus();
      iframe.contentWindow.print();
    } catch (e) {}

    if (!beforePrintFired) {
      try {
        injectDirectPrintHost();
        window.focus();
        window.print();
      } catch (e) {}
    }

    window.removeEventListener('beforeprint', markFired);
    try { iframe.contentWindow?.removeEventListener('beforeprint', markFired); } catch (e) {}

    if (!beforePrintFired) {
      cleanupDirectPrint();
    }
  };

  window.__triggerInAppPrint = triggerSmartPrint;
  btnPrint.onclick = triggerSmartPrint;

  actions.append(btnPrint, btnClose);
  bar.append(titleEl, actions);
  card.append(bar, iframe);
  overlay.append(card);
  document.body.appendChild(overlay);
  return overlay;
}

(function patchBlankWindowOpenForPrint() {
  const nativeOpen = window.open.bind(window);
  window.open = function(url, target, features) {
    if ((!url || url === 'about:blank') && (!target || target === '_blank')) {
      if (window.self === window.top) {
        try {
          const nativeWin = nativeOpen(url || '', target || '_blank', features);
          if (nativeWin) return nativeWin;
        } catch (e) {}
      }
      const vDoc = {
        _buf: '',
        fonts: { ready: Promise.resolve() },
        open() { this._buf = ''; },
        write(s) { this._buf += String(s || ''); },
        writeln(s) { this._buf += String(s || '') + '\n'; },
        close() { openInAppPrintPreview(this._buf); }
      };
      return {
        document: vDoc,
        addEventListener(ev, fn) { if (ev === 'load' && typeof fn === 'function') setTimeout(fn, 80); },
        focus() {},
        print() {},
        close() { const el = document.getElementById('inapp-print-overlay'); if (el) el.remove(); }
      };
    }
    return nativeOpen(url, target, features);
  };
})();

// =====================================================
// MODULE F: EMPLOYEE LOST / DAMAGED SALARY DEDUCTIONS & PRINT FORM
// =====================================================
const USAGE_DEDUCTION_TIERS = [
  { minMonths: 0, maxMonths: 3, rate: 100, labelKm: 'ក្រោម ៣ ខែ', labelEn: '< 3 Months' },
  { minMonths: 3, maxMonths: 6, rate: 80, labelKm: '៣ – ៦ ខែ', labelEn: '3–6 Months' },
  { minMonths: 6, maxMonths: 12, rate: 60, labelKm: '៦ – ១២ ខែ', labelEn: '6–12 Months' },
  { minMonths: 12, maxMonths: 24, rate: 40, labelKm: '១ – ២ ឆ្នាំ', labelEn: '1–2 Years' },
  { minMonths: 24, maxMonths: 36, rate: 25, labelKm: '២ – ៣ ឆ្នាំ', labelEn: '2–3 Years' },
  { minMonths: 36, maxMonths: Infinity, rate: 15, labelKm: 'លើស ៣ ឆ្នាំ', labelEn: '> 3 Years' }
];

function calcUsageDurationAndRate(startDateStr, incidentDateStr) {
  const start = startDateStr ? new Date(startDateStr) : null;
  const end = incidentDateStr ? new Date(incidentDateStr) : new Date();
  if (!start || isNaN(start.getTime()) || isNaN(end.getTime()) || end < start) {
    return { usageMonths: 0, usageDays: 0, recommendedRate: 100, tier: USAGE_DEDUCTION_TIERS[0] };
  }
  const diffDays = Math.max(0, Math.floor((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24)));
  const exactMonths = Number((diffDays / 30.4375).toFixed(1));
  const tier = USAGE_DEDUCTION_TIERS.find(x => exactMonths >= x.minMonths && exactMonths < x.maxMonths) || USAGE_DEDUCTION_TIERS[USAGE_DEDUCTION_TIERS.length - 1];
  return { usageMonths: exactMonths, usageDays: diffDays, recommendedRate: tier.rate, tier };
}

function openEmployeeDeductionModal(preset = null) {
  const km = currentLang === 'km';
  const presetAsset = preset?.asset_id ? DB.assets.find(a => a.id === +preset.asset_id) : null;
  const empId = preset?.employee_id || presetAsset?.current_holder_id || '';
  const empObj = empId ? DB.employees.find(e => e.id === +empId) : null;
  const startDate = presetAsset?.purchase_date || new Date().toISOString().split('T')[0];
  const incDate = preset?.date || new Date().toISOString().split('T')[0];
  const calc = calcUsageDurationAndRate(startDate, incDate);
  const origCost = preset?.cost || presetAsset?.purchase_price || 0;

  document.getElementById('modalContainer').classList.add('modal-lg');
  document.getElementById('modalContainer').classList.remove('modal-xl', 'modal-md');
  document.getElementById('modalTitle').textContent = `💸 ${km ? 'កាត់លុយបុគ្គលិក (ធ្វើបាត់ ឬធ្វើខូចរបស់ក្រុមហ៊ុន)' : 'Employee Lost/Damaged Salary Deduction'}`;
  document.getElementById('modalBody').innerHTML = `
    <form onsubmit="saveEmployeeDeduction(event)" class="space-y-4">
      <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
        <div>
          <label class="text-sm font-medium">${km ? 'សាមីខ្លួន (បុគ្គលិក)' : 'Employee'} *</label>
          <select id="ded_emp" class="input" required onchange="document.getElementById('ded_plate').value=(DB.employees.find(x=>x.id==+this.value)?.plate_no||'')">
            <option value="">${t('selectPrompt')}</option>
            ${DB.employees.map(e => `<option value="${e.id}" ${+empId === e.id ? 'selected' : ''}>${escapeHtml(e.employee_id || e.code)} - ${escapeHtml(e.full_name)}</option>`).join('')}
          </select>
        </div>
        <div>
          <label class="text-sm font-medium">${km ? 'ប្រភេទករណី' : 'Incident Type'}</label>
          <select id="ded_type" class="input">
            <option value="damaged" ${preset?.type === 'damaged' ? 'selected' : ''}>${km ? 'ធ្វើខូចខាតសម្ភារៈ (Damaged)' : 'Damaged'}</option>
            <option value="lost" ${preset?.type === 'lost' ? 'selected' : ''}>${km ? 'ធ្វើបាត់បង់សម្ភារៈ (Lost)' : 'Lost'}</option>
          </select>
        </div>
      </div>

      <div class="grid grid-cols-1 md:grid-cols-3 gap-3">
        <div class="md:col-span-2">
          <label class="text-sm font-medium">${km ? 'ជ្រើសរើសសម្ភារៈក្នុងប្រព័ន្ធ' : 'Select Asset (Optional)'}</label>
          <select id="ded_asset" class="input" onchange="onSelectDedAsset()">
            <option value="">${km ? '-- ឬវាយបញ្ចូលឈ្មោះខាងក្រោម --' : '-- Or enter manually below --'}</option>
            ${DB.assets.map(a => `<option value="${a.id}" ${presetAsset?.id === a.id ? 'selected' : ''}>${escapeHtml(a.asset_id)} - ${escapeHtml(a.item_name)} ($${Number(a.purchase_price || 0)})</option>`).join('')}
          </select>
        </div>
        <div>
          <label class="text-sm font-medium">${km ? 'ស្លាកលេខរថយន្ត' : 'Plate No.'}</label>
          <input id="ded_plate" class="input" value="${escapeHtml(presetAsset?.plate_no || empObj?.plate_no || '')}" placeholder="2AB-1234">
        </div>
      </div>

      <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
        <div>
          <label class="text-sm font-medium">${km ? 'ឈ្មោះសម្ភារៈ / គ្រឿងបន្លាស់' : 'Asset / Property Name'} *</label>
          <input id="ded_asset_name" class="input" required value="${escapeHtml(presetAsset?.item_name || '')}">
        </div>
        <div>
          <label class="text-sm font-medium">${km ? 'លេខកូដសម្ភារៈ' : 'Asset Code'}</label>
          <input id="ded_asset_code" class="input font-mono" value="${escapeHtml(presetAsset?.asset_id || '')}">
        </div>
      </div>

      <div class="grid grid-cols-2 md:grid-cols-4 gap-3">
        <div>
          <label class="text-sm font-medium">${km ? 'ថ្ងៃទទួល / ទិញ' : 'Issue / Purchase Date'}</label>
          <input id="ded_start_date" type="date" class="input" value="${startDate}" onchange="recalcEmployeeDeductionUI(true)">
        </div>
        <div>
          <label class="text-sm font-medium">${km ? 'ថ្ងៃបាត់ / ខូច' : 'Incident Date'}</label>
          <input id="ded_inc_date" type="date" class="input" value="${incDate}" onchange="recalcEmployeeDeductionUI(true)">
        </div>
        <div>
          <label class="text-sm font-medium">${km ? 'តម្លៃដើម / ជួសជុល ($)' : 'Original / Repair ($)'} *</label>
          <input id="ded_orig_price" type="number" step="0.01" min="0" class="input font-mono-num" required value="${origCost}" oninput="recalcEmployeeDeductionUI(false)">
        </div>
        <div>
          <label class="text-sm font-medium">${km ? 'ភាគរយត្រូវកាត់ (%)' : 'Rate (%)'} *</label>
          <input id="ded_pct" type="number" min="0" max="100" class="input font-mono-num font-bold text-red-600" required value="${calc.recommendedRate}" oninput="recalcEmployeeDeductionUI(false)">
        </div>
      </div>

      <div class="p-3 rounded-xl bg-amber-50 border border-amber-200 space-y-2">
        <div class="flex flex-wrap justify-between items-center gap-2 text-xs">
          <div id="ded_usage_summary" class="font-semibold text-amber-900"></div>
          <div id="ded_total_summary" class="font-bold text-red-600 text-sm font-mono-num"></div>
        </div>
        <div class="grid grid-cols-3 md:grid-cols-6 gap-1.5">
          ${USAGE_DEDUCTION_TIERS.map(tier => `<button type="button" onclick="document.getElementById('ded_pct').value=${tier.rate};recalcEmployeeDeductionUI(false);" class="px-2 py-1 text-[11px] rounded border border-amber-300 bg-white hover:bg-red-50 font-semibold">${tier.labelKm} (${tier.rate}%)</button>`).join('')}
        </div>
      </div>

      <div class="grid grid-cols-1 md:grid-cols-2 gap-3 items-center">
        <div>
          <label class="text-sm font-medium">${km ? 'ចំនួនខែកាត់បង់រំលស់' : 'Installment Months'}</label>
          <input id="ded_months" type="number" min="1" max="24" class="input font-mono-num" value="1" oninput="recalcEmployeeDeductionUI(false)">
        </div>
        <label class="flex items-center gap-2 text-sm font-medium pt-5 cursor-pointer">
          <input id="ded_payroll_link" type="checkbox" checked>
          <span>${km ? 'ភ្ជាប់កាត់ក្នុងបញ្ជីប្រាក់ខែដោយស្វ័យប្រវត្តិ' : 'Auto-deduct in Payroll generation'}</span>
        </label>
      </div>

      <div>
        <label class="text-sm font-medium">${km ? 'មូលហេតុ / ការពិពណ៌នា' : 'Reason / Details'}</label>
        <textarea id="ded_reason" rows="2" class="input"></textarea>
      </div>

      <div class="flex justify-end gap-2 pt-3 border-t">
        <button type="button" onclick="closeModal()" class="btn btn-secondary">${t('cancel')}</button>
        <button type="submit" class="btn btn-danger">💾 ${t('save')}</button>
      </div>
    </form>
  `;
  openModal();
  recalcEmployeeDeductionUI(false);
}

function onSelectDedAsset() {
  const a = DB.assets.find(x => x.id === +document.getElementById('ded_asset').value);
  if (!a) return;
  document.getElementById('ded_asset_name').value = a.item_name || '';
  document.getElementById('ded_asset_code').value = a.asset_id || '';
  if (a.plate_no) document.getElementById('ded_plate').value = a.plate_no;
  if (a.purchase_date) document.getElementById('ded_start_date').value = a.purchase_date;
  if (a.purchase_price) document.getElementById('ded_orig_price').value = a.purchase_price;
  if (a.current_holder_id && !document.getElementById('ded_emp').value) {
    document.getElementById('ded_emp').value = a.current_holder_id;
    const emp = DB.employees.find(e => e.id === a.current_holder_id);
    if (!a.plate_no && emp?.plate_no) document.getElementById('ded_plate').value = emp.plate_no;
  }
  recalcEmployeeDeductionUI(true);
}

function recalcEmployeeDeductionUI(updateRate) {
  const startDate = document.getElementById('ded_start_date')?.value;
  const incDate = document.getElementById('ded_inc_date')?.value;
  const calc = calcUsageDurationAndRate(startDate, incDate);
  if (updateRate && document.getElementById('ded_pct')) {
    document.getElementById('ded_pct').value = calc.recommendedRate;
  }
  const orig = +document.getElementById('ded_orig_price')?.value || 0;
  const pct = +document.getElementById('ded_pct')?.value || 0;
  const months = Math.max(1, +document.getElementById('ded_months')?.value || 1);
  const totalDed = (orig * pct) / 100;
  const monthlyDed = totalDed / months;
  const km = currentLang === 'km';
  const sumEl = document.getElementById('ded_usage_summary');
  const totEl = document.getElementById('ded_total_summary');
  if (sumEl) {
    sumEl.textContent = km
      ? `រយៈពេលប្រើប្រាស់៖ ${calc.usageMonths} ខែ (${calc.usageDays} ថ្ងៃ) · កម្រិត៖ ${calc.tier.labelKm} (${calc.recommendedRate}%)`
      : `Usage: ${calc.usageMonths} mo (${calc.usageDays}d) · Tier: ${calc.tier.labelEn} (${calc.recommendedRate}%)`;
  }
  if (totEl) {
    totEl.textContent = km
      ? `ត្រូវកាត់សរុប៖ $${totalDed.toFixed(2)} ($${monthlyDed.toFixed(2)}/ខែ)`
      : `Total: $${totalDed.toFixed(2)} ($${monthlyDed.toFixed(2)}/mo)`;
  }
}

function saveEmployeeDeduction(e) {
  e.preventDefault();
  const empId = +document.getElementById('ded_emp').value;
  const emp = DB.employees.find(x => x.id === empId);
  if (!emp) return;
  const assetId = +document.getElementById('ded_asset').value || null;
  const startDate = document.getElementById('ded_start_date').value;
  const incDate = document.getElementById('ded_inc_date').value;
  const calc = calcUsageDurationAndRate(startDate, incDate);
  const origPrice = Math.max(0, +document.getElementById('ded_orig_price').value || 0);
  const pct = Math.min(100, Math.max(0, +document.getElementById('ded_pct').value || 0));
  const totalDed = Number(((origPrice * pct) / 100).toFixed(2));
  const months = Math.max(1, +document.getElementById('ded_months').value || 1);
  const monthlyDed = Number((totalDed / months).toFixed(2));
  const id = DB.nextId.deduction++;
  const code = 'DED-' + String(id).padStart(4, '0');
  if (!Array.isArray(DB.employeeDeductions)) DB.employeeDeductions = [];
  DB.employeeDeductions.push({
    id,
    code,
    employee_id: emp.id,
    employee_code: emp.employee_id || emp.code,
    employee_name: emp.full_name,
    department_name: getDeptName(emp.department_id),
    position_name: getPosName(emp.position_id),
    asset_id: assetId,
    asset_code: document.getElementById('ded_asset_code').value.trim(),
    asset_name: document.getElementById('ded_asset_name').value.trim(),
    plate_no: document.getElementById('ded_plate').value.trim() || emp.plate_no || '',
    incident_type: document.getElementById('ded_type').value,
    purchase_or_issue_date: startDate,
    incident_date: incDate,
    usage_months: calc.usageMonths,
    usage_days: calc.usageDays,
    original_price: origPrice,
    charge_percent: pct,
    deduction_amount: totalDed,
    installment_months: months,
    monthly_deduction: monthlyDed,
    paid_amount: 0,
    apply_to_payroll: !!document.getElementById('ded_payroll_link').checked,
    status: 'deducting',
    reason: document.getElementById('ded_reason').value.trim(),
    created_at: new Date().toISOString()
  });
  logAudit(currentUser?.id, 'CREATE_DEDUCTION', 'payroll', id, `Deduction ${code}: $${totalDed} (${pct}%) for ${emp.full_name}`);
  saveDB();
  closeModal();
  renderAssetIssues();
  switchIssueTab('deductions');
  toast('✅ ' + t('savedMsg'));
}

function markEmployeeDeductionSettled(id) {
  const ded = (DB.employeeDeductions || []).find(x => x.id === id);
  if (!ded) return;
  ded.status = 'settled';
  ded.paid_amount = ded.deduction_amount;
  saveDB();
  renderAssetIssues();
  switchIssueTab('deductions');
  toast('✅ ' + t('updatedMsg'));
}

function deleteEmployeeDeduction(id) {
  if (!confirm(t('confirmDelete'))) return;
  DB.employeeDeductions = (DB.employeeDeductions || []).filter(x => x.id !== id);
  saveDB();
  renderAssetIssues();
  switchIssueTab('deductions');
  toast('🗑️ ' + t('deletedMsg'));
}

function printEmployeeDeductionPDF(id) {
  const ded = (DB.employeeDeductions || []).find(x => x.id === id);
  if (!ded) return;
  const w = window.open('', '_blank');
  if (!w) { toast('❌ Browser blocked popup', 'error'); return; }
  const emp = DB.employees.find(e => e.id === ded.employee_id);
  const company = (DB.companies || [])[0] || {};
  const logoHtml = getCompanyLogo() ? `<img src="${getCompanyLogo()}" style="width:100%;height:100%;object-fit:contain;">` : '<span style="font-weight:bold;color:#1e3a8a;">LOGO</span>';
  const incidentLabel = ded.incident_type === 'lost' ? 'ធ្វើបាត់បង់សម្ភារៈក្រុមហ៊ុន (Lost)' : 'ធ្វើខូចខាតសម្ភារៈក្រុមហ៊ុន (Damaged)';
  const now = new Date();
  const dateDisplay = `${now.getDate()}/${now.getMonth()+1}/${now.getFullYear()}`;
  const tiersHtml = USAGE_DEDUCTION_TIERS.map(tier => {
    const active = ded.usage_months >= tier.minMonths && ded.usage_months < tier.maxMonths;
    return `<div class="tier-item ${active ? 'active' : ''}"><div>${escapeHtml(tier.labelKm)}</div><div style="font-size:11px;margin-top:2px;">កាត់ ${tier.rate}%</div></div>`;
  }).join('');

  w.document.write(`<!DOCTYPE html><html lang="km"><head><meta charset="UTF-8"><title>លិខិតកាត់ប្រាក់បៀវត្ស - ${escapeHtml(ded.code)}</title>
  <link href="https://fonts.googleapis.com/css2?family=Moul&family=Siemreap&family=Kantumruy+Pro:wght@500;600;700&display=swap" rel="stylesheet">
  <style>
    @page { size: A4 portrait; margin: 12mm; }
    * { box-sizing: border-box; }
    body { font-family: 'Siemreap', 'Kantumruy Pro', sans-serif; color: #0f172a; font-size: 11.5px; line-height: 1.65; margin: 0; padding: 12px 16px; background: #fff; }
    .moul { font-family: 'Moul', serif; color: #1e3a8a; }
    .hdr { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #1e3a8a; padding-bottom: 10px; margin-bottom: 12px; }
    .hdr-left { display: flex; gap: 10px; align-items: center; max-width: 60%; }
    .logo { width: 58px; height: 58px; border: 1px solid #cbd5e1; border-radius: 8px; overflow: hidden; display: flex; align-items: center; justify-content: center; }
    .hdr-right { text-align: center; line-height: 1.7; font-size: 11px; }
    .doc-title { text-align: center; margin: 10px 0 4px; font-size: 14px; }
    .doc-sub { text-align: center; font-size: 11px; color: #475569; margin-bottom: 10px; }
    .meta-bar { display: flex; justify-content: space-between; background: #f8fafc; border: 1px solid #cbd5e1; border-radius: 6px; padding: 6px 10px; margin-bottom: 10px; font-size: 11px; }
    .sec-title { font-weight: 700; color: #1e3a8a; background: #eff6ff; border-left: 3px solid #1e40af; padding: 4px 8px; margin: 10px 0 6px; font-size: 11.5px; }
    table { width: 100%; border-collapse: collapse; margin-bottom: 8px; font-size: 11px; }
    th, td { border: 1px solid #475569; padding: 5px 8px; text-align: left; vertical-align: middle; }
    th { background: #f1f5f9; font-weight: 700; color: #1e293b; }
    .num { text-align: right; font-family: monospace; font-weight: 700; }
    .tier-grid { display: grid; grid-template-columns: repeat(6, 1fr); gap: 4px; margin: 6px 0 10px; }
    .tier-item { border: 1px solid #cbd5e1; border-radius: 5px; padding: 4px 5px; text-align: center; font-size: 9.5px; background: #f8fafc; }
    .tier-item.active { border: 2px solid #dc2626; background: #fef2f2; color: #991b1b; font-weight: 700; }
    .declare { border: 1px dashed #64748b; background: #fffbeb; padding: 8px 10px; border-radius: 6px; font-size: 11px; margin: 8px 0 12px; }
    .sig-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; margin-top: 14px; text-align: center; align-items: start; }
    .sig-box { border: 1px solid #cbd5e1; border-radius: 8px; padding: 8px 6px 10px; min-height: 175px; display: flex; flex-direction: column; justify-content: space-between; }
    .sig-role { font-weight: 700; color: #1e3a8a; font-size: 11px; line-height: 1.4; }
    .sig-sub { font-size: 9.5px; color: #64748b; }
    .thumb-frame { width: 84px; height: 96px; border: 1.5px solid #0f172a; border-radius: 6px; margin: 6px auto; display: flex; align-items: center; justify-content: center; font-size: 9px; color: #94a3b8; }
    .sig-space { height: 78px; }
    .sig-name { border-top: 1px dotted #475569; padding-top: 4px; font-size: 10px; }
    .no-print { text-align: center; margin-top: 18px; padding-top: 10px; border-top: 1px dashed #cbd5e1; }
    .btn { padding: 9px 22px; background: #1e40af; color: #fff; border: none; border-radius: 8px; cursor: pointer; font-family: inherit; font-size: 12px; margin: 0 4px; }
    @media print { .no-print { display: none; } body { padding: 0; } }
  </style></head><body>
  <div class="hdr">
    <div class="hdr-left">
      <div class="logo">${logoHtml}</div>
      <div>
        <div class="moul" style="font-size:11.5px;">${escapeHtml(DB.settings.companyName || '')}</div>
        <div style="font-weight:700;font-size:10px;color:#334155;">${escapeHtml(DB.settings.companyNameEn || '')}</div>
        <div style="font-size:10px;color:#64748b;">${escapeHtml(company.address || 'ភ្នំពេញ')} · Tel: ${escapeHtml(company.phone || '-')}</div>
      </div>
    </div>
    <div class="hdr-right">
      <div class="moul" style="font-size:11px;">ព្រះរាជាណាចក្រកម្ពុជា</div>
      <div class="moul" style="font-size:10.5px;">ជាតិ សាសនា ព្រះមហាក្សត្រ</div>
    </div>
  </div>
  <div class="doc-title moul">លិខិតកាត់ប្រាក់បៀវត្សបុគ្គលិក (ករណីធ្វើបាត់ ឬធ្វើខូចសម្ភារៈក្រុមហ៊ុន)</div>
  <div class="doc-sub">EMPLOYEE SALARY DEDUCTION FORM FOR LOST OR DAMAGED COMPANY PROPERTY</div>
  <div class="meta-bar">
    <div><strong>លេខឯកសារ:</strong> <span style="font-family:monospace;color:#1e40af;font-weight:bold;">${escapeHtml(ded.code)}</span></div>
    <div><strong>ប្រភេទករណី:</strong> <span style="color:#dc2626;font-weight:bold;">${escapeHtml(incidentLabel)}</span></div>
    <div><strong>ថ្ងៃចេញលិខិត:</strong> ${dateDisplay}</div>
  </div>
  <div class="sec-title">១. ព័ត៌មានសាមីខ្លួន (Employee Details)</div>
  <table><tbody>
    <tr><th style="width:18%;">ឈ្មោះបុគ្គលិក</th><td style="width:32%;font-weight:bold;">${escapeHtml(ded.employee_name)}</td><th style="width:18%;">អត្តលេខ (ID)</th><td style="width:32%;font-family:monospace;">${escapeHtml(ded.employee_code || emp?.employee_id || '-')}</td></tr>
    <tr><th>ផ្នែក / នាយកដ្ឋាន</th><td>${escapeHtml(ded.department_name || '-')}</td><th>មុខតំណែង</th><td>${escapeHtml(ded.position_name || '-')}</td></tr>
    <tr><th>លេខទូរស័ព្ទ</th><td>${escapeHtml(emp?.phone || '-')}</td><th>អត្តសញ្ញាណប័ណ្ណ</th><td style="font-family:monospace;">${escapeHtml(emp?.national_id || '-')}</td></tr>
  </tbody></table>
  <div class="sec-title">២. ព័ត៌មានសម្ភារៈ និងការគណនាភាគរយកាត់តាមរយៈពេលប្រើប្រាស់</div>
  <table><tbody>
    <tr><th style="width:22%;">ឈ្មោះសម្ភារៈ/ទ្រព្យសម្បត្តិ</th><td style="width:34%;font-weight:bold;">${escapeHtml(ded.asset_name)}</td><th style="width:18%;">លេខកូដ / ស្លាកលេខ</th><td style="width:26%;font-family:monospace;">${escapeHtml(ded.asset_code || '-')} ${ded.plate_no ? '/ ' + escapeHtml(ded.plate_no) : ''}</td></tr>
    <tr><th>ថ្ងៃទទួល / ថ្ងៃទិញ</th><td style="font-family:monospace;">${escapeHtml(ded.purchase_or_issue_date || '-')}</td><th>ថ្ងៃបាត់ / ខូចខាត</th><td style="font-family:monospace;">${escapeHtml(ded.incident_date)}</td></tr>
    <tr><th>រយៈពេលប្រើប្រាស់</th><td style="font-weight:bold;color:#1e40af;">${ded.usage_months} ខែ (${ded.usage_days} ថ្ងៃ)</td><th>តម្លៃដើម / ជួសជុល ($)</th><td class="num">$${Number(ded.original_price || 0).toFixed(2)}</td></tr>
    <tr><th>ភាគរយត្រូវកាត់តាមរយៈពេល</th><td style="font-weight:bold;color:#dc2626;font-size:13px;">${Number(ded.charge_percent).toFixed(0)}%</td><th>ទឹកប្រាក់ត្រូវកាត់សរុប ($)</th><td class="num" style="color:#dc2626;font-size:13px;">$${Number(ded.deduction_amount || 0).toFixed(2)}</td></tr>
    <tr><th>ការកាត់បង់រំលស់</th><td>កាត់ចំនួន <strong>${ded.installment_months} ខែ</strong> · ភ្ជាប់ប្រាក់ខែ៖ <strong>${ded.apply_to_payroll ? 'បាទ/ចាស' : 'ទេ'}</strong></td><th>ទឹកប្រាក់កាត់ក្នុង ១ ខែ</th><td class="num" style="color:#b45309;">$${Number(ded.monthly_deduction || 0).toFixed(2)} / ខែ</td></tr>
    <tr><th>មូលហេតុ / កំណត់ចំណាំ</th><td colspan="3">${escapeHtml(ded.reason || '-')}</td></tr>
  </tbody></table>
  <div style="font-size:10px;color:#475569;font-weight:bold;">គោលការណ៍កាត់ភាគរយតាមរយៈពេលប្រើប្រាស់៖</div>
  <div class="tier-grid">${tiersHtml}</div>
  <div class="declare"><strong>សេចក្តីប្រកាសយល់ព្រមរបស់សាមីខ្លួន៖</strong> ខ្ញុំបាទ/នាងខ្ញុំឈ្មោះ <strong>${escapeHtml(ded.employee_name)}</strong> សូមទទួលស្គាល់ថាពិតជាបានធ្វើឱ្យ${ded.incident_type === 'lost' ? 'បាត់បង់' : 'ខូចខាត'}សម្ភារៈរបស់ក្រុមហ៊ុនដូចមានរៀបរាប់ខាងលើពិតប្រាកដមែន ហើយសូមយល់ព្រមឱ្យក្រុមហ៊ុនធ្វើការកាត់ប្រាក់បៀវត្សរ៍ចំនួន <strong>$${Number(ded.deduction_amount).toFixed(2)}</strong> (${ded.charge_percent}% នៃតម្លៃដើម) តាមគោលការណ៍រយៈពេលប្រើប្រាស់ ($${Number(ded.monthly_deduction).toFixed(2)}/ខែ សម្រាប់ ${ded.installment_months} ខែ) ដោយស្ម័គ្រចិត្ត។</div>
  <div class="sig-grid">
    <div class="sig-box"><div><div class="sig-role">ស្នាមមេដៃសាមីខ្លួន</div><div class="sig-sub">(អ្នកធ្វើបាត់ ឬធ្វើខូចរបស់ក្រុមហ៊ុន)</div></div><div class="thumb-frame">ស្នាមមេដៃស្តាំ</div><div class="sig-name">ឈ្មោះ៖ <strong>${escapeHtml(ded.employee_name)}</strong><br/>ថ្ងៃទី: ____/____/20____</div></div>
    <div class="sig-box"><div><div class="sig-role">រដ្ឋបាលផ្នែករថយន្ត</div><div class="sig-sub">Fleet Administration</div></div><div class="sig-space"></div><div class="sig-name">ហត្ថលេខា៖ __________________<br/>ថ្ងៃទី: ____/____/20____</div></div>
    <div class="sig-box"><div><div class="sig-role">ប្រធានចាត់ចែងរថយន្ត</div><div class="sig-sub">Fleet Operations Manager</div></div><div class="sig-space"></div><div class="sig-name">ហត្ថលេខា៖ __________________<br/>ថ្ងៃទី: ____/____/20____</div></div>
    <div class="sig-box"><div><div class="sig-role">ជំនួយការអគ្គនាយក</div><div class="sig-sub">Assistant to Director General</div></div><div class="sig-space"></div><div class="sig-name">ហត្ថលេខា៖ __________________<br/>ថ្ងៃទី: ____/____/20____</div></div>
  </div>
  <div class="no-print"><button onclick="window.print()" class="btn">🖨️ បោះពុម្ព / Save PDF</button><button onclick="try{window.parent.document.getElementById('inapp-print-overlay')?.remove();}catch(e){window.close();}" class="btn" style="background:#64748b;">បិទ</button></div>
  </body></html>`);
  w.document.close();
}

// =====================================================
// AFTER EFFECTS LOTTIE INITIALIZER
// =====================================================
(function initAfterEffectsLottie() {
  const fallbackOrbit = {
    v: '5.9.0', fr: 60, ip: 0, op: 180, w: 120, h: 120, nm: 'AE_Orbit', ddd: 0, assets: [],
    layers: [
      {
        ddd: 0, ind: 1, ty: 4, nm: 'Ring1', sr: 1,
        ks: {
          o: { a: 0, k: 100 },
          r: { a: 1, k: [{ t: 0, s: [0], e: [360], i: { x: [0.5], y: [0.5] }, o: { x: [0.5], y: [0.5] } }, { t: 180, s: [360] }] },
          p: { a: 0, k: [60, 60, 0] }, a: { a: 0, k: [0, 0, 0] }, s: { a: 0, k: [100, 100, 100] }
        },
        shapes: [{
          ty: 'gr', nm: 'G1',
          it: [
            { ty: 'el', p: { a: 0, k: [0, 0] }, s: { a: 0, k: [92, 92] } },
            { ty: 'st', c: { a: 0, k: [0.145, 0.388, 0.922, 1] }, o: { a: 0, k: 95 }, w: { a: 0, k: 4 }, lc: 2, lj: 2 },
            { ty: 'tm', s: { a: 0, k: 0 }, e: { a: 0, k: 68 }, o: { a: 0, k: 0 } },
            { ty: 'tr', p: { a: 0, k: [0, 0] }, a: { a: 0, k: [0, 0] }, s: { a: 0, k: [100, 100] }, r: { a: 0, k: 0 }, o: { a: 0, k: 100 } }
          ]
        }],
        ip: 0, op: 180, st: 0
      },
      {
        ddd: 0, ind: 2, ty: 4, nm: 'Ring2', sr: 1,
        ks: {
          o: { a: 0, k: 100 },
          r: { a: 1, k: [{ t: 0, s: [360], e: [0], i: { x: [0.5], y: [0.5] }, o: { x: [0.5], y: [0.5] } }, { t: 180, s: [0] }] },
          p: { a: 0, k: [60, 60, 0] }, a: { a: 0, k: [0, 0, 0] }, s: { a: 0, k: [100, 100, 100] }
        },
        shapes: [{
          ty: 'gr', nm: 'G2',
          it: [
            { ty: 'el', p: { a: 0, k: [0, 0] }, s: { a: 0, k: [64, 64] } },
            { ty: 'st', c: { a: 0, k: [0.063, 0.725, 0.506, 1] }, o: { a: 0, k: 90 }, w: { a: 0, k: 3.5 }, lc: 2, lj: 2 },
            { ty: 'tm', s: { a: 0, k: 10 }, e: { a: 0, k: 72 }, o: { a: 0, k: 0 } },
            { ty: 'tr', p: { a: 0, k: [0, 0] }, a: { a: 0, k: [0, 0] }, s: { a: 0, k: [100, 100] }, r: { a: 0, k: 0 }, o: { a: 0, k: 100 } }
          ]
        }],
        ip: 0, op: 180, st: 0
      }
    ]
  };

  function mountWithPack(pack) {
    window.__AE_MOTION_PACK__ = pack;
    window.dispatchEvent(new CustomEvent('hr-db-updated'));
    if (typeof lottie === 'undefined') return;
    const targets = [
      { id: 'aeLoadingLottie', data: pack.loadingOrbit || fallbackOrbit },
      { id: 'aeLoginLottie', data: pack.loginCrest || fallbackOrbit }
    ];
    targets.forEach(function(item) {
      const el = document.getElementById(item.id);
      if (el && !el.dataset.lottieMounted) {
        el.dataset.lottieMounted = '1';
        lottie.loadAnimation({
          container: el,
          renderer: 'svg',
          loop: true,
          autoplay: true,
          animationData: JSON.parse(JSON.stringify(item.data))
        });
      }
    });
  }

  fetch('after-effects-motion.json')
    .then(function(r) { return r.ok ? r.json() : Promise.reject(new Error('HTTP ' + r.status)); })
    .then(mountWithPack)
    .catch(function() {
      mountWithPack({ loginCrest: fallbackOrbit, loadingOrbit: fallbackOrbit });
    });
})();
