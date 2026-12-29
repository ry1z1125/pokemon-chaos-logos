const SAVE_KEYS = {
  chaos: "pcl_save_chaos",
  logos: "pcl_save_logos",
  home: "pcl_save_home"
};

export function getSaveKey(version = "chaos") {
  return SAVE_KEYS[version] || `pcl_save_${version}`;
}

export function loadSave(version = "chaos", defaultData = null) {
  const key = getSaveKey(version);
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return defaultData;
    return JSON.parse(raw);
  } catch {
    return defaultData;
  }
}

export function writeSave(version = "chaos", data) {
  const key = getSaveKey(version);
  localStorage.setItem(key, JSON.stringify({
    ...data,
    version,
    updatedAt: new Date().toISOString()
  }));
}

export function clearSave(version = "chaos") {
  localStorage.removeItem(getSaveKey(version));
}