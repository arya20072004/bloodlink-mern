// Adds sample accounts for trying BloodLink: one hospital and several donors.
// Run with: npm run seed
//
// Every sample account uses an email ending in SEED_DOMAIN. Running the script again
// replaces only those accounts and their data; nothing else in the database is touched.

const { env, assertRequiredEnv } = require('./config/env');
const { connectDB, disconnectDB } = require('./config/db');
const { User, DonorProfile, Request } = require('./models');
const { hashPassword } = require('./utils/password');
const { todayInIndia, addDays } = require('./utils/dates');

const SEED_DOMAIN = 'seed.bloodlink.test';
const SEED_PASSWORD = 'bloodlink-demo';
const SEED_EMAIL = new RegExp(`@${SEED_DOMAIN.replace(/\./g, '\\.')}$`);

const daysAgo = (days, now) => addDays(todayInIndia(now), -days);

// Different groups, areas and donation dates, so matching and eligibility can be seen.
const DONORS = [
  { name: 'Asha Patil', bloodGroup: 'O-', area: 'kothrud', donatedDaysAgo: null, note: 'eligible, can give to every group' },
  { name: 'Rahul Deshmukh', bloodGroup: 'A+', area: 'kothrud', donatedDaysAgo: 120, note: 'eligible' },
  { name: 'Sneha Joshi', bloodGroup: 'O+', area: 'kothrud', donatedDaysAgo: 90, note: 'eligible from today' },
  { name: 'Arjun Kale', bloodGroup: 'A-', area: 'kothrud', donatedDaysAgo: 89, note: 'eligible tomorrow' },
  { name: 'Meera Kulkarni', bloodGroup: 'B+', area: 'kothrud', donatedDaysAgo: 30, note: 'not eligible for 60 days' },
  { name: 'Vikram Shah', bloodGroup: 'AB+', area: 'kothrud', donatedDaysAgo: null, available: false, note: 'marked unavailable' },
  { name: 'Priya Nair', bloodGroup: 'O-', area: 'baner', donatedDaysAgo: null, note: 'eligible, different area' },
];

const emailFor = (name) => `${name.split(' ')[0].toLowerCase()}@${SEED_DOMAIN}`;

// Removes earlier sample accounts and everything that points at them.
async function removeSeedData() {
  const ids = (await User.find({ email: SEED_EMAIL }, '_id')).map(({ _id }) => _id);
  await Request.deleteMany({ hospital: { $in: ids } });
  await Request.updateMany({}, { $pull: { responders: { donor: { $in: ids } } } });
  await DonorProfile.deleteMany({ user: { $in: ids } });
  await User.deleteMany({ _id: { $in: ids } });
  return ids.length;
}

async function seed(now = new Date()) {
  const removed = await removeSeedData();
  const passwordHash = await hashPassword(SEED_PASSWORD);

  const hospital = await User.create({
    name: 'Seed City Hospital',
    email: `hospital@${SEED_DOMAIN}`,
    passwordHash,
    role: 'hospital',
  });

  const donors = [];
  for (const [index, donor] of DONORS.entries()) {
    const user = await User.create({ name: donor.name, email: emailFor(donor.name), passwordHash, role: 'donor' });
    await DonorProfile.create({
      user: user._id,
      bloodGroup: donor.bloodGroup,
      area: donor.area,
      city: 'Pune',
      phone: `90000000${String(index + 1).padStart(2, '0')}`,
      lastDonationDate: donor.donatedDaysAgo === null ? null : daysAgo(donor.donatedDaysAgo, now),
      available: donor.available ?? true,
    });
    donors.push({ ...donor, email: user.email });
  }

  return { removed, hospital: { name: hospital.name, email: hospital.email }, donors };
}

async function main() {
  if (process.env.NODE_ENV === 'production') {
    throw new Error('Refusing to add sample accounts while NODE_ENV is production.');
  }
  assertRequiredEnv();
  await connectDB(env.mongoUri);
  try {
    const result = await seed();
    console.log(`Removed ${result.removed} earlier sample accounts.`);
    console.log(`\nAll sample accounts use the password: ${SEED_PASSWORD}\n`);
    console.table([
      { role: 'hospital', email: result.hospital.email, name: result.hospital.name },
      ...result.donors.map((donor) => ({
        role: `donor ${donor.bloodGroup}`,
        email: donor.email,
        name: donor.name,
        area: donor.area,
        status: donor.note,
      })),
    ]);
  } finally {
    await disconnectDB();
  }
}

if (require.main === module) {
  main().catch((err) => {
    console.error(`Seeding failed: ${err.message}`);
    process.exitCode = 1;
  });
}

module.exports = { seed, removeSeedData, SEED_DOMAIN, SEED_PASSWORD, DONORS };
