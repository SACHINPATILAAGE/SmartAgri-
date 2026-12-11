export const API_URL =
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

export interface DemoEquipment {
  id: string;
  owner_id: string | null;
  owner_name: string;
  name: string;
  type: string;
  description: string;
  condition?: string;
  deposit_amount?: number;
  price_per_day: number;
  village: string;
  latitude?: number;
  longitude?: number;
  image_url: string | null;
  images?: string[];
  available: boolean;
  verification_status?: "pending" | "verified" | "rejected";
}

export interface DemoJob {
  id: string;
  farmer_id: string | null;
  farmer_name: string;
  title: string;
  description: string;
  village: string;
  wage_per_day: number;
  work_date: string;
  workers_needed: number;
  status: string;
}

export interface DemoApplication {
  id: string;
  job_id: string;
  worker_id: string;
  worker_name: string;
  worker_village: string;
  note: string;
  status: "pending" | "accepted" | "rejected";
}

export interface DemoWorkerProfile {
  id: string;
  name: string;
  village: string;
  district: string;
  skills: string[];
  experience_years: number;
  expected_wage_per_day: number;
  available: boolean;
  latitude: number;
  longitude: number;
  phone: string;
}

export interface DemoWorkRequest {
  id: string;
  worker_id: string;
  worker_name: string;
  farmer_id: string;
  farmer_name: string;
  village: string;
  work_date: string;
  offered_wage: number;
  message: string;
  status: "pending" | "accepted" | "rejected";
}

export const DEMO_EQUIPMENT: DemoEquipment[] = [
  {
    id: "demo-eq-1",
    owner_id: null,
    owner_name: "Ramesh Kulkarni",
    name: "Mahindra 575 DI Tractor (45 HP)",
    type: "Tractor",
    description: "Reliable 45 HP tractor suited for ploughing, haulage, and trolley transport.",
    condition: "Excellent",
    deposit_amount: 2000,
    price_per_day: 1800,
    village: "Baramati",
    latitude: 18.1516,
    longitude: 74.5768,
    image_url: "https://images.unsplash.com/photo-1592982537447-7440770cbfc9?auto=format&fit=crop&w=800&q=80",
    available: true,
    verification_status: "verified",
  },
  {
    id: "demo-eq-2",
    owner_id: null,
    owner_name: "Suresh Patil",
    name: "Shaktiman 6-Feet Rotavator",
    type: "Rotavator",
    description: "Heavy-duty 42-blade rotavator for fine seedbed preparation.",
    condition: "Good",
    deposit_amount: 1000,
    price_per_day: 950,
    village: "Shirur",
    latitude: 18.8266,
    longitude: 74.3746,
    image_url: "https://images.unsplash.com/photo-1500937386664-56d1dfef3854?auto=format&fit=crop&w=800&q=80",
    available: true,
    verification_status: "verified",
  },
  {
    id: "demo-eq-3",
    owner_id: null,
    owner_name: "Ganesh Pawar",
    name: "John Deere Multi-Crop Harvester",
    type: "Harvester",
    description: "Self-propelled combine harvester ideal for soyabean, wheat, and gram.",
    condition: "Excellent",
    deposit_amount: 5000,
    price_per_day: 4500,
    village: "Indapur",
    latitude: 18.1135,
    longitude: 75.0281,
    image_url: "https://images.unsplash.com/photo-1574943320219-553eb213f72d?auto=format&fit=crop&w=800&q=80",
    available: true,
    verification_status: "verified",
  },
  {
    id: "demo-eq-4",
    owner_id: null,
    owner_name: "Vijay Deshmukh",
    name: "Aspee Tractor-Mounted Boom Sprayer (400L)",
    type: "Sprayer",
    description: "400-litre boom sprayer with 12-nozzle uniform coverage.",
    condition: "Good",
    deposit_amount: 500,
    price_per_day: 700,
    village: "Junnar",
    latitude: 19.2089,
    longitude: 73.8744,
    image_url: "https://images.unsplash.com/photo-1625246333195-78d9c38ad449?auto=format&fit=crop&w=800&q=80",
    available: true,
    verification_status: "pending",
  },
  {
    id: "demo-eq-5",
    owner_id: null,
    owner_name: "Prakash Shinde",
    name: "Swaraj 744 FE Tractor (48 HP)",
    type: "Tractor",
    description: "High-torque 48 HP tractor available for deep ploughing and sugarcane carting.",
    condition: "Good",
    deposit_amount: 2000,
    price_per_day: 1950,
    village: "Daund",
    latitude: 18.4648,
    longitude: 74.579,
    image_url: "https://images.unsplash.com/photo-1530267981375-f0de937f5f13?auto=format&fit=crop&w=800&q=80",
    available: true,
    verification_status: "verified",
  },
  {
    id: "demo-eq-6",
    owner_id: null,
    owner_name: "Anil Jadhav",
    name: "9-Tyne Seed-cum-Fertilizer Drill",
    type: "Seeder",
    description: "Precision row-planting seed drill for soyabean, groundnut, and wheat.",
    condition: "Good",
    deposit_amount: 800,
    price_per_day: 800,
    village: "Khed",
    latitude: 18.854,
    longitude: 73.8842,
    image_url: "https://images.unsplash.com/photo-1464226184884-fa280b87c399?auto=format&fit=crop&w=800&q=80",
    available: true,
    verification_status: "verified",
  },
  {
    id: "demo-eq-7",
    owner_id: null,
    owner_name: "Nitin Bhosale",
    name: "High-Capacity Grain Thresher",
    type: "Thresher",
    description: "Tractor-PTO driven multicrop thresher for jowar, bajra, wheat, and pulses.",
    condition: "Fair",
    deposit_amount: 1000,
    price_per_day: 1300,
    village: "Haveli",
    latitude: 18.5204,
    longitude: 73.8567,
    image_url: "https://images.unsplash.com/photo-1523348837708-15d4a09cfac2?auto=format&fit=crop&w=800&q=80",
    available: true,
    verification_status: "pending",
  },
  {
    id: "demo-eq-8",
    owner_id: null,
    owner_name: "Mahesh More",
    name: "Honda Battery Knapsack & Power Sprayer Kit",
    type: "Sprayer",
    description: "Portable 20L dual-battery sprayer kit for orchards and vineyards.",
    condition: "Excellent",
    deposit_amount: 300,
    price_per_day: 400,
    village: "Mulshi",
    latitude: 18.5011,
    longitude: 73.5135,
    image_url: "https://images.unsplash.com/photo-1586771107445-d3ca888129ff?auto=format&fit=crop&w=800&q=80",
    available: true,
    verification_status: "verified",
  },
];

export const DEMO_JOBS: DemoJob[] = [
  {
    id: "demo-job-1",
    farmer_id: null,
    farmer_name: "Dattatray Jagtap",
    title: "Soyabean Harvesting & Bundling",
    description: "Need experienced workers for morning harvesting and bundling across 3 acres. Lunch and tea provided.",
    village: "Baramati",
    wage_per_day: 550,
    work_date: "2026-12-13",
    workers_needed: 6,
    status: "open",
  },
  {
    id: "demo-job-2",
    farmer_id: null,
    farmer_name: "Sunita Kale",
    title: "Onion Transplanting (Kharif Plot)",
    description: "Transplanting healthy onion seedlings into raised beds.",
    village: "Junnar",
    wage_per_day: 500,
    work_date: "2026-12-14",
    workers_needed: 8,
    status: "open",
  },
  {
    id: "demo-job-3",
    farmer_id: null,
    farmer_name: "Babasaheb Thorat",
    title: "Sugarcane Earthing-Up & Weeding",
    description: "Manual inter-cultivation and weeding in 2.5-acre sugarcane field.",
    village: "Indapur",
    wage_per_day: 600,
    work_date: "2026-12-15",
    workers_needed: 5,
    status: "open",
  },
  {
    id: "demo-job-4",
    farmer_id: null,
    farmer_name: "Kavita Gaikwad",
    title: "Tomato Staking, Pruning & Picking",
    description: "Treating and tying tomato plants plus sorting ripe crate-ready produce.",
    village: "Khed",
    wage_per_day: 480,
    work_date: "2026-12-13",
    workers_needed: 4,
    status: "open",
  },
  {
    id: "demo-job-5",
    farmer_id: null,
    farmer_name: "Rajendra Pisal",
    title: "Drip Irrigation Lateral Laying",
    description: "Laying 16mm drip laterals across 4-acre pomegranate orchard.",
    village: "Shirur",
    wage_per_day: 650,
    work_date: "2026-12-16",
    workers_needed: 3,
    status: "open",
  },
  {
    id: "demo-job-6",
    farmer_id: null,
    farmer_name: "Harishchandra Shelke",
    title: "Paddy Nursery Weeding & Fertilizing",
    description: "Careful hand weeding and basal dose application in paddy plot.",
    village: "Mulshi",
    wage_per_day: 520,
    work_date: "2026-12-14",
    workers_needed: 6,
    status: "open",
  },
];

export const DEMO_WORKERS: DemoWorkerProfile[] = [
  {
    id: "demo-worker-1",
    name: "Omraje Shendage",
    village: "Junnar",
    district: "PUNE",
    skills: ["Onion Transplanting", "Spraying", "Harvesting"],
    experience_years: 6,
    expected_wage_per_day: 520,
    available: true,
    latitude: 19.2089,
    longitude: 73.8744,
    phone: "9822011223",
  },
  {
    id: "demo-worker-2",
    name: "Ranjana Shinde",
    village: "Baramati",
    district: "PUNE",
    skills: ["Soyabean Harvesting", "Weeding", "Grading"],
    experience_years: 8,
    expected_wage_per_day: 500,
    available: true,
    latitude: 18.1516,
    longitude: 74.5768,
    phone: "9822044556",
  },
  {
    id: "demo-worker-3",
    name: "Santosh Mane",
    village: "Shirur",
    district: "PUNE",
    skills: ["Drip Irrigation", "Tractor Driving", "Sugarcane Earthing-Up"],
    experience_years: 10,
    expected_wage_per_day: 650,
    available: true,
    latitude: 18.8266,
    longitude: 74.3746,
    phone: "9822077889",
  },
  {
    id: "demo-worker-4",
    name: "Meena Chavan",
    village: "Niphad",
    district: "NASHIK",
    skills: ["Grape Pruning", "Onion Sorting", "Vegetable Picking"],
    experience_years: 7,
    expected_wage_per_day: 550,
    available: true,
    latitude: 20.0736,
    longitude: 74.1046,
    phone: "9822099001",
  },
];
