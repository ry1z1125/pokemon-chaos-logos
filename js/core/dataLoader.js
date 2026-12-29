const DEFAULT_MERGE_KEYS = ["pokemon", "moves", "abilities", "items", "encounters", "trainers"];

function isPlainObject(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

export function deepMerge(target, source) {
  const result = isPlainObject(target) ? { ...target } : {};
  if (!isPlainObject(source)) return result;

  for (const [key, value] of Object.entries(source)) {
    if (Array.isArray(value)) {
      result[key] = [...value];
    } else if (isPlainObject(value) && isPlainObject(result[key])) {
      result[key] = deepMerge(result[key], value);
    } else {
      result[key] = value;
    }
  }
  return result;
}

async function fetchJsonOptional(path) {
  try {
    const res = await fetch(path, { cache: "no-store" });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

export async function loadGameData(version = "chaos", options = {}) {
  const basePath = options.basePath ?? "./data";
  const dlcList = options.dlcList ?? ["dlc1", "dlc2"];

  const layers = [];
  const baseFiles = ["typeChart", "pokemon", "moves", "abilities", "items", "encounters"];
  const baseData = {};

  for (const name of baseFiles) {
    const json = await fetchJsonOptional(`${basePath}/base/${name}.json`);
    if (json) baseData[name] = json;
  }
  layers.push(baseData);

  const versionData = await fetchJsonOptional(`${basePath}/versions/${version}.json`);
  if (versionData) layers.push(versionData);

  for (const dlc of dlcList) {
    const manifest = await fetchJsonOptional(`${basePath}/${dlc}/manifest.json`);
    if (!manifest || manifest.enabled === false) continue;

    const dlcBundle = {};
    for (const key of DEFAULT_MERGE_KEYS) {
      const json = await fetchJsonOptional(`${basePath}/${dlc}/${key}.json`);
      if (json) dlcBundle[key] = json;
    }
    layers.push(dlcBundle);
  }

  return layers.reduce((acc, layer) => deepMerge(acc, layer), {});
}