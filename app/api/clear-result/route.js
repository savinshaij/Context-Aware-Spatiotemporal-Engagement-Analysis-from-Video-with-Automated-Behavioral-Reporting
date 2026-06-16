import { NextResponse } from 'next/server';
import fs from 'fs/promises';
import path from 'path';
import os from 'os';

export async function GET() {
  try {
    const tmpDir = os.tmpdir();
    // clear from /tmp
    await fs.unlink(path.join(tmpDir, `latest_result.json`)).catch(() => {});
    
    // also clear new-result.json from root to be thoroughly clean
    await fs.unlink(path.join(process.cwd(), 'new-result.json')).catch(() => {});

    return NextResponse.json({ success: true, message: 'Temp data cleared' });
  } catch (err) {
    return NextResponse.json({ success: true });
  }
}
