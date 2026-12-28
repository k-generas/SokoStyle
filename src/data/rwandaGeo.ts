export interface RwandaProvince {
  name: string;
  districts: Array<{
    name: string;
    legacyLabel?: string;
    sectors: string[];
    neighborhoods: string[];
  }>;
}

export const RWANDA_GEO_HIERARCHY: RwandaProvince[] = [
  {
    name: 'Kigali City',
    districts: [
      {
        name: 'Gasabo',
        legacyLabel: 'Gasabo (Kigali)',
        sectors: [
          'Kimironko', 'Remera', 'Kacyiru', 'Kimihurura', 'Gisozi', 'Kinyinya',
          'Gikomero', 'Jali', 'Jabana', 'Nduba', 'Ndera', 'Bumbogo', 'Rusororo', 'Rutunga', 'Gatsata',
        ],
        neighborhoods: ['Kibagabaga', 'Nyarutarama', 'Gishushu', 'Kabuga', 'Kagugu', 'Batsinda', 'Zindiro'],
      },
      {
        name: 'Nyarugenge',
        legacyLabel: 'Nyarugenge (Kigali)',
        sectors: [
          'Nyarugenge', 'Nyamirambo', 'Gitega', 'Muhima', 'Kimisagara', 'Rwezamenyo',
          'Kigali', 'Kanyinya', 'Mageragere', 'Nyakabanda',
        ],
        neighborhoods: ['Kiyovu', 'CBD / Town', 'Biryogo', 'Cosmos', 'Nyabugogo', 'Rugunga'],
      },
      {
        name: 'Kicukiro',
        legacyLabel: 'Kicukiro (Kigali)',
        sectors: [
          'Kicukiro', 'Niboye', 'Gikondo', 'Kanombe', 'Kagarama', 'Gatenga',
          'Gahanga', 'Masaka', 'Nyarugunga', 'Kigarama',
        ],
        neighborhoods: ['Sonatube', 'Kabeza', 'Kicukiro Centre', 'Nyanza', 'Busanza', 'Rebero'],
      },
    ],
  },
  {
    name: 'Northern Province',
    districts: [
      {
        name: 'Musanze',
        legacyLabel: 'Musanze',
        sectors: ['Muhoza', 'Cyuve', 'Kimonyi', 'Kinigi', 'Busogo', 'Gataraga', 'Musanze', 'Nkotsi'],
        neighborhoods: ['Musanze Town', 'Ruhengeri', 'Byangabo', 'Kinigi Gateway'],
      },
      { name: 'Burera', sectors: ['Cyanika', 'Cyeru', 'Gahunga', 'Kinoni', 'Rusarabuye'], neighborhoods: ['Butaro'] },
      { name: 'Gakenke', sectors: ['Gakenke', 'Cyabingo', 'Kivuruga', 'Nemba', 'Rushashi'], neighborhoods: ['Gakenke Centre'] },
      { name: 'Gicumbi', sectors: ['Byumba', 'Bwisige', 'Kageyo', 'Miyove', 'Rukomo'], neighborhoods: ['Byumba Town'] },
      { name: 'Rulindo', sectors: ['Base', 'Bushoki', 'Cyungo', 'Shyorongi', 'Tumba'], neighborhoods: ['Base', 'Shyorongi'] },
    ],
  },
  {
    name: 'Western Province',
    districts: [
      {
        name: 'Rubavu',
        legacyLabel: 'Rubavu',
        sectors: ['Gisenyi', 'Rubavu', 'Nyamyumba', 'Nyakiriba', 'Rugerero', 'Kanama'],
        neighborhoods: ['Gisenyi Beachfront', 'Petite Barrière', 'Tam Tam', 'Byahi'],
      },
      {
        name: 'Rusizi',
        legacyLabel: 'Rusizi',
        sectors: ['Kamembe', 'Gihundwe', 'Mururu', 'Nkanka', 'Bugarama'],
        neighborhoods: ['Kamembe Town', 'Cyangugu', 'Bugarama'],
      },
      { name: 'Karongi', sectors: ['Bwishyura', 'Rubengera', 'Gishyita', 'Mubuga', 'Rugabano'], neighborhoods: ['Kibuye'] },
      { name: 'Nyabihu', sectors: ['Mukamira', 'Jenda', 'Bigogwe', 'Kabatwa', 'Rambura'], neighborhoods: ['Mukamira'] },
      { name: 'Nyamasheke', sectors: ['Kanjongo', 'Kagano', 'Shangi', 'Cyato', 'Ruharambuga'], neighborhoods: ['Nyamasheke Centre'] },
      { name: 'Ngororero', sectors: ['Ngororero', 'Hindiro', 'Kabaya', 'Muhororo', 'Sovu'], neighborhoods: ['Ngororero Centre'] },
      { name: 'Rutsiro', sectors: ['Gihango', 'Boneza', 'Kigeyo', 'Mushonyi', 'Nyabirasi'], neighborhoods: ['Rutsiro Centre'] },
    ],
  },
  {
    name: 'Southern Province',
    districts: [
      {
        name: 'Huye',
        legacyLabel: 'Huye',
        sectors: ['Ngoma', 'Tumba', 'Mukura', 'Mbazi', 'Ruhashya', 'Simbi'],
        neighborhoods: ['Butare Town', 'Tumba', 'UR Huye Campus'],
      },
      {
        name: 'Muhanga',
        legacyLabel: 'Muhanga',
        sectors: ['Nyamabuye', 'Shyogwe', 'Cyeza', 'Kabacuzi', 'Kibangu'],
        neighborhoods: ['Gitarama Town', 'Muhanga Taxi Park'],
      },
      { name: 'Gisagara', sectors: ['Ndora', 'Save', 'Mugombwa', 'Mamba', 'Kansi'], neighborhoods: ['Save'] },
      { name: 'Kamonyi', sectors: ['Runda', 'Gacurabwenge', 'Rugalika', 'Mugina', 'Nyamiyaga'], neighborhoods: ['Ruyenzi', 'Bishenyi'] },
      { name: 'Nyamagabe', sectors: ['Gasaka', 'Kaduha', 'Kitabi', 'Cyanika', 'Tare'], neighborhoods: ['Gikongoro'] },
      { name: 'Nyanza', sectors: ['Busasamana', 'Kigoma', 'Mukingo', 'Muyira', 'Rwabicuma'], neighborhoods: ['Nyanza Town'] },
      { name: 'Nyaruguru', sectors: ['Kibeho', 'Munini', 'Mata', 'Ngera', 'Ruramba'], neighborhoods: ['Kibeho'] },
      { name: 'Ruhango', sectors: ['Ruhango', 'Byimana', 'Kinazi', 'Mbuye', 'Mwendo'], neighborhoods: ['Ruhango Town'] },
    ],
  },
  {
    name: 'Eastern Province',
    districts: [
      {
        name: 'Rwamagana',
        legacyLabel: 'Rwamagana',
        sectors: ['Kigabiro', 'Muhazi', 'Mwulire', 'Fumbwe', 'Musha', 'Nzige'],
        neighborhoods: ['Rwamagana Town', 'Nsinda'],
      },
      {
        name: 'Nyagatare',
        legacyLabel: 'Nyagatare',
        sectors: ['Nyagatare', 'Mimuli', 'Karangazi', 'Katabagemu', 'Matimba', 'Rukomo'],
        neighborhoods: ['Nyagatare Town', 'Ryabega'],
      },
      { name: 'Bugesera', sectors: ['Nyamata', 'Mayange', 'Ntarama', 'Ruhuha', 'Juru'], neighborhoods: ['Nyamata Town', 'Kanzenze'] },
      { name: 'Gatsibo', sectors: ['Kabarore', 'Kiramuruzi', 'Kiziguro', 'Murambi', 'Rugarama'], neighborhoods: ['Kabarore'] },
      { name: 'Kayonza', sectors: ['Mukarange', 'Kayonza', 'Gahini', 'Kabare', 'Rwinkwavu'], neighborhoods: ['Kayonza Town', 'Gahini'] },
      { name: 'Kirehe', sectors: ['Kirehe', 'Gahara', 'Mahama', 'Nyarubuye', 'Rusumo'], neighborhoods: ['Nyakarambi'] },
      { name: 'Ngoma', sectors: ['Kibungo', 'Karembo', 'Mugesera', 'Rukira', 'Sake'], neighborhoods: ['Kibungo Town'] },
    ],
  },
];

export function findProvinceByDistrict(districtRaw: string): string {
  const clean = districtRaw.toLowerCase().replace(/\(kigali\)/g, '').trim();
  for (const prov of RWANDA_GEO_HIERARCHY) {
    if (prov.districts.some((d) => d.name.toLowerCase() === clean)) {
      return prov.name;
    }
  }
  return 'Kigali City';
}

export function getDistrictEntry(districtRaw: string) {
  const clean = districtRaw.toLowerCase().replace(/\(kigali\)/g, '').trim();
  for (const prov of RWANDA_GEO_HIERARCHY) {
    const found = prov.districts.find((d) => d.name.toLowerCase() === clean);
    if (found) return { province: prov.name, ...found };
  }
  return null;
}

export function formatRwandaLocation(loc?: {
  country?: string;
  province?: string;
  district?: string;
  sector?: string;
  cell?: string;
  village?: string;
  neighborhood?: string;
}): string {
  if (!loc) return 'Rwanda';
  const parts = [loc.neighborhood, loc.sector, loc.district?.replace(/\(kigali\)/i, '').trim(), loc.province, loc.country || 'Rwanda']
    .map((p) => (p ?? '').trim())
    .filter(Boolean);
  // Deduplicate adjacent identical names (e.g. Nyarugenge sector & district)
  const unique: string[] = [];
  for (const p of parts) {
    if (!unique.some((u) => u.toLowerCase() === p.toLowerCase())) {
      unique.push(p);
    }
  }
  return unique.join(', ');
}
