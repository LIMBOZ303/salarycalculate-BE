import dotenv from 'dotenv';
import mongoose from 'mongoose';
import connectDB from '../src/config/db.js';
import Revenue from '../src/models/Revenue.js';
import { toDateKey } from '../src/utils/dateRange.js';

dotenv.config();

const toStoredDate = (dateKey) => new Date(`${dateKey}T12:00:00.000Z`);

const run = async () => {
  try {
    await connectDB();

    const cursor = Revenue.find({
      $or: [{ dateKey: { $exists: false } }, { dateKey: null }, { dateKey: '' }],
    }).cursor();

    let scanned = 0;
    let fixed = 0;

    for await (const revenue of cursor) {
      scanned += 1;
      try {
        const dateKey = toDateKey(revenue.date);
        revenue.dateKey = dateKey;
        revenue.date = toStoredDate(dateKey);
        await revenue.save();
        fixed += 1;
      } catch (error) {
        console.log(`Skip revenue ${revenue._id}: ${error.message}`);
      }
    }

    console.log(`Scanned: ${scanned}`);
    console.log(`Fixed: ${fixed}`);
    await mongoose.disconnect();
    process.exit(0);
  } catch (error) {
    console.error('Fix revenue dateKey failed:', error.message);
    await mongoose.disconnect();
    process.exit(1);
  }
};

run();
