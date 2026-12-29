import {
  Customer,
  GarageStoreData,
  InvoiceRecord,
  PaymentMethod,
  PaymentRecord,
  RepairJob,
  Vehicle,
} from '../types';
import {
  derivePaymentStatus,
  generateInvoiceNumber,
  generatePaymentId,
  getOffsetDateISO,
  getTodayISO,
} from '../utils/format';

export const DEFAULT_WORKSHOP_DETAILS = {
  workshopName: 'GarageFlow Motors',
  ownerName: 'Rajesh Sharma',
  workshopPhone: '+91 98450 77890',
  workshopEmail: 'service@garageflowmotors.in',
  workshopAddress: 'No. 14, 80 Feet Road, Koramangala 4th Block, Bengaluru 560034',
  workshopGst: '29AABCG4521K1Z5',
};

export function buildSeedPayments(jobs: RepairJob[]): {
  payments: PaymentRecord[];
  nextPaymentSequence: number;
} {
  const nowIso = new Date().toISOString();
  const payments: PaymentRecord[] = [];
  let seq = 1;

  // Create realistic payment records linked to existing delivered/completed/active jobs
  const methods: PaymentMethod[] = ['UPI', 'Cash', 'Card'];
  jobs.slice(0, 7).forEach((job, idx) => {
    const method = methods[idx % methods.length];
    let advance = 0;
    let additional = 0;
    let notes = '';

    if (job.status === 'Delivered') {
      advance = Math.round(job.repairCost * 0.4);
      additional = job.repairCost - advance;
      notes = 'Settled in full at delivery.';
    } else if (job.status === 'Completed') {
      advance = Math.round(job.repairCost * 0.5);
      additional = 0;
      notes = 'Advance collected; remaining due on pickup.';
    } else if (job.status === 'Repairing') {
      advance = Math.round(job.repairCost * 0.35);
      additional = 0;
      notes = 'Advance received for parts & intake.';
    } else {
      return;
    }

    const remaining = Math.max(0, job.repairCost - (advance + additional));
    payments.push({
      id: generatePaymentId(seq++),
      jobId: job.id,
      totalRepairCost: job.repairCost,
      advancePayment: advance,
      additionalPayment: additional,
      remainingBalance: remaining,
      method,
      status: derivePaymentStatus(job.repairCost, advance + additional),
      paymentDate: job.createdAt,
      notes,
      updatedAt: nowIso,
    });
  });

  return { payments, nextPaymentSequence: seq };
}

export function buildSeedInvoices(
  jobs: RepairJob[],
  customers: Customer[],
  vehicles: Vehicle[],
  payments: PaymentRecord[]
): { invoices: InvoiceRecord[]; nextInvoiceSequence: number } {
  const nowIso = new Date().toISOString();
  const custMap = new Map(customers.map((c) => [c.id, c]));
  const vehMap = new Map(vehicles.map((v) => [v.id, v]));
  const payByJob = new Map(payments.map((p) => [p.jobId, p]));

  const invoices: InvoiceRecord[] = [];
  let seq = 1;

  jobs
    .filter((j) => j.status === 'Delivered' || j.status === 'Completed')
    .slice(0, 3)
    .forEach((job) => {
      const cust = custMap.get(job.customerId);
      const veh = vehMap.get(job.vehicleId);
      const pay = payByJob.get(job.id);
      const partsCharges = Math.round((job.repairCost * 0.6) / 10) * 10;
      const labourCharges = Math.max(0, job.repairCost - partsCharges);
      const totalAmount = partsCharges + labourCharges;
      const advancePaid = pay ? pay.advancePayment + pay.additionalPayment : 0;

      invoices.push({
        id: `inv_${seq}`,
        invoiceNumber: generateInvoiceNumber(seq++),
        jobId: job.id,
        invoiceDate: job.expectedDeliveryDate || getTodayISO(),
        customerName: cust?.name || 'Customer',
        customerPhone: cust?.phone || '',
        vehicleRegistration: veh?.registrationNumber || '—',
        vehicleModel: veh ? `${veh.brand} ${veh.model}` : 'Motorcycle',
        jobDescription: job.problemDescription,
        partsCharges,
        labourCharges,
        totalAmount,
        advancePayment: advancePaid,
        balanceDue: Math.max(0, totalAmount - advancePaid),
        notes: 'Thank you for servicing with GarageFlow Motors.',
        updatedAt: nowIso,
      });
    });

  return { invoices, nextInvoiceSequence: seq };
}

export function buildSeedData(): GarageStoreData {
  const today = getTodayISO();
  const yearShort = String(new Date().getFullYear()).slice(-2);
  const nowIso = new Date().toISOString();

  const baseCustomers: Customer[] = [
      {
        id: 'cust_01',
        name: 'Arjun Kulkarni',
        phone: '+91 98450 21834',
        address: '42, 4th Block, Koramangala, Bengaluru',
        createdAt: getOffsetDateISO(-45),
      },
      {
        id: 'cust_02',
        name: 'Priya Nair',
        phone: '+91 98861 77420',
        address: '18, Indiranagar 2nd Stage, Bengaluru',
        createdAt: getOffsetDateISO(-38),
      },
      {
        id: 'cust_03',
        name: 'Vikram Deshmukh',
        phone: '+91 97312 66105',
        address: '7, HSR Layout Sector 2, Bengaluru',
        createdAt: getOffsetDateISO(-30),
      },
      {
        id: 'cust_04',
        name: 'Karthik Reddy',
        phone: '+91 99002 54198',
        address: '112, BTM Layout 1st Stage, Bengaluru',
        createdAt: getOffsetDateISO(-24),
      },
      {
        id: 'cust_05',
        name: 'Sneha Joshi',
        phone: '+91 96115 39042',
        address: '29, Jayanagar 3rd Block, Bengaluru',
        createdAt: getOffsetDateISO(-19),
      },
      {
        id: 'cust_06',
        name: 'Mohammed Irfan',
        phone: '+91 94480 88213',
        address: '5, Shivajinagar Main Rd, Bengaluru',
        createdAt: getOffsetDateISO(-12),
      },
      {
        id: 'cust_07',
        name: 'Deepak Verma',
        phone: '+91 98204 19567',
        address: '84, Whitefield Main Rd, Bengaluru',
        createdAt: getOffsetDateISO(-7),
      },
      {
        id: 'cust_08',
        name: 'Ananya Iyer',
        phone: '+91 97400 62311',
        address: '14, Malleshwaram 8th Cross, Bengaluru',
        createdAt: getOffsetDateISO(-3),
      },
    ];
    const baseVehicles: Vehicle[] = [
      {
        id: 'veh_01',
        customerId: 'cust_01',
        registrationNumber: 'KA-01-MJ-4821',
        brand: 'Royal Enfield',
        model: 'Classic 350 Reborn',
        type: 'Cruiser',
        year: 2023,
        createdAt: getOffsetDateISO(-45),
      },
      {
        id: 'veh_02',
        customerId: 'cust_01',
        registrationNumber: 'KA-01-HN-9034',
        brand: 'Honda',
        model: 'Activa 6G',
        type: 'Scooter',
        year: 2022,
        createdAt: getOffsetDateISO(-20),
      },
      {
        id: 'veh_03',
        customerId: 'cust_02',
        registrationNumber: 'KA-03-KD-7712',
        brand: 'Ather',
        model: '450X Gen 3',
        type: 'Electric',
        year: 2024,
        createdAt: getOffsetDateISO(-38),
      },
      {
        id: 'veh_04',
        customerId: 'cust_03',
        registrationNumber: 'MH-12-PQ-3319',
        brand: 'KTM',
        model: 'Duke 250',
        type: 'Sports',
        year: 2022,
        createdAt: getOffsetDateISO(-30),
      },
      {
        id: 'veh_05',
        customerId: 'cust_04',
        registrationNumber: 'KA-05-TR-6140',
        brand: 'TVS',
        model: 'Apache RTR 160 4V',
        type: 'Sports',
        year: 2021,
        createdAt: getOffsetDateISO(-24),
      },
      {
        id: 'veh_06',
        customerId: 'cust_05',
        registrationNumber: 'KA-05-EM-2285',
        brand: 'Suzuki',
        model: 'Access 125',
        type: 'Scooter',
        year: 2023,
        createdAt: getOffsetDateISO(-19),
      },
      {
        id: 'veh_07',
        customerId: 'cust_06',
        registrationNumber: 'KA-04-AB-5508',
        brand: 'Bajaj',
        model: 'Pulsar NS200',
        type: 'Sports',
        year: 2020,
        createdAt: getOffsetDateISO(-12),
      },
      {
        id: 'veh_08',
        customerId: 'cust_07',
        registrationNumber: 'KA-53-JL-8410',
        brand: 'Hero',
        model: 'Splendor Plus',
        type: 'Commuter',
        year: 2021,
        createdAt: getOffsetDateISO(-7),
      },
      {
        id: 'veh_09',
        customerId: 'cust_08',
        registrationNumber: 'KA-02-CR-1904',
        brand: 'Yamaha',
        model: 'FZ-S FI V4',
        type: 'Commuter',
        year: 2024,
        createdAt: getOffsetDateISO(-3),
      },
      {
        id: 'veh_10',
        customerId: 'cust_03',
        registrationNumber: 'KA-51-MN-4012',
        brand: 'Honda',
        model: "CB350 H'ness",
        type: 'Cruiser',
        year: 2023,
        createdAt: getOffsetDateISO(-15),
      },
    ];
    const baseJobs: RepairJob[] = [
      {
        id: `GF-${yearShort}-0101`,
        customerId: 'cust_02',
        vehicleId: 'veh_03',
        problemDescription: 'Belt drive tension calibration and front brake pad replacement.',
        repairCost: 2450,
        expectedDeliveryDate: getOffsetDateISO(-5),
        status: 'Delivered',
        notes: 'Belt aligned to spec; brake fluid topped up.',
        createdAt: getOffsetDateISO(-6),
        updatedAt: nowIso,
      },
      {
        id: `GF-${yearShort}-0102`,
        customerId: 'cust_04',
        vehicleId: 'veh_05',
        problemDescription: 'Periodic 15,000 km service, engine oil change, chain sprocket cleaning.',
        repairCost: 1850,
        expectedDeliveryDate: getOffsetDateISO(-4),
        status: 'Delivered',
        notes: 'Used Motul 10W-30 semi-synthetic oil.',
        createdAt: getOffsetDateISO(-5),
        updatedAt: nowIso,
      },
      {
        id: `GF-${yearShort}-0103`,
        customerId: 'cust_07',
        vehicleId: 'veh_08',
        problemDescription: 'Self-start motor failing in cold mornings, battery check required.',
        repairCost: 3100,
        expectedDeliveryDate: getOffsetDateISO(-3),
        status: 'Delivered',
        notes: 'Replaced Exide 4Ah battery under warranty check.',
        createdAt: getOffsetDateISO(-4),
        updatedAt: nowIso,
      },
      {
        id: `GF-${yearShort}-0104`,
        customerId: 'cust_01',
        vehicleId: 'veh_02',
        problemDescription: 'CVT clutch vibration between 25–40 km/h and air filter replacement.',
        repairCost: 2200,
        expectedDeliveryDate: getOffsetDateISO(-2),
        status: 'Delivered',
        notes: 'Cleaned clutch shoes and replaced roller weights.',
        createdAt: getOffsetDateISO(-3),
        updatedAt: nowIso,
      },
      {
        id: `GF-${yearShort}-0105`,
        customerId: 'cust_03',
        vehicleId: 'veh_10',
        problemDescription: 'Full engine servicing, oil filter swap, and rear tyre balancing.',
        repairCost: 3900,
        expectedDeliveryDate: getOffsetDateISO(-1),
        status: 'Completed',
        notes: 'Test ridden 4 km, smooth clutch engagement. Ready for pickup.',
        createdAt: getOffsetDateISO(-2),
        updatedAt: nowIso,
      },
      {
        id: `GF-${yearShort}-0106`,
        customerId: 'cust_05',
        vehicleId: 'veh_06',
        problemDescription: 'Rear shock absorber squeaking noise and headlamp bulb replacement.',
        repairCost: 1650,
        expectedDeliveryDate: getOffsetDateISO(-1),
        status: 'Completed',
        notes: 'Installed LED headlamp assembly and lubricated bushes.',
        createdAt: getOffsetDateISO(-1),
        updatedAt: nowIso,
      },
      {
        id: `GF-${yearShort}-0107`,
        customerId: 'cust_01',
        vehicleId: 'veh_01',
        problemDescription: 'Clutch plate slipping in 4th gear, front fork oil seal leaking.',
        repairCost: 5400,
        expectedDeliveryDate: today,
        status: 'Repairing',
        notes: 'Fork oil seals replaced; assembling clutch pack now.',
        createdAt: today,
        updatedAt: nowIso,
      },
      {
        id: `GF-${yearShort}-0108`,
        customerId: 'cust_03',
        vehicleId: 'veh_04',
        problemDescription: 'Coolant leak near radiator hose and ABS sensor warning light.',
        repairCost: 4750,
        expectedDeliveryDate: getOffsetDateISO(2),
        status: 'Waiting for Parts',
        notes: 'OEM radiator hose ordered from Pune hub, arriving tomorrow morning.',
        createdAt: today,
        updatedAt: nowIso,
      },
      {
        id: `GF-${yearShort}-0109`,
        customerId: 'cust_06',
        vehicleId: 'veh_07',
        problemDescription: 'Low mileage, carburetor tuning, and chain sprocket kit noise.',
        repairCost: 2800,
        expectedDeliveryDate: getOffsetDateISO(1),
        status: 'Inspection',
        notes: 'Checking valve clearance and air-fuel ratio before final estimate.',
        createdAt: today,
        updatedAt: nowIso,
      },
      {
        id: `GF-${yearShort}-0110`,
        customerId: 'cust_08',
        vehicleId: 'veh_09',
        problemDescription: 'First free-style checkup, engine oil flush, and rear disc brake noise.',
        repairCost: 1450,
        expectedDeliveryDate: getOffsetDateISO(1),
        status: 'Received',
        notes: 'Logged at intake bay 2. Customer requested call before extra work.',
        createdAt: today,
        updatedAt: nowIso,
      },
      {
        id: `GF-${yearShort}-0111`,
        customerId: 'cust_04',
        vehicleId: 'veh_05',
        problemDescription: 'Handlebar wobble above 70 km/h and cone set bearing check.',
        repairCost: 1950,
        expectedDeliveryDate: getOffsetDateISO(2),
        status: 'Repairing',
        notes: 'Greasing steering stem races and checking wheel trueness.',
        createdAt: getOffsetDateISO(-1),
        updatedAt: nowIso,
      },
    ];

  const { payments, nextPaymentSequence } = buildSeedPayments(baseJobs);
  const { invoices, nextInvoiceSequence } = buildSeedInvoices(
    baseJobs,
    baseCustomers,
    baseVehicles,
    payments
  );

  return {
    ...DEFAULT_WORKSHOP_DETAILS,
    customers: baseCustomers,
    vehicles: baseVehicles,
    jobs: baseJobs,
    payments,
    invoices,
    nextJobSequence: 112,
    nextPaymentSequence,
    nextInvoiceSequence,
  };
}
