import { del } from '@vercel/blob';
import { NextResponse } from 'next/server';
import { isManagedBlobUrl } from '@/lib/blob-host';
import { errorMessage } from '@/lib/errors';
import { requireAdmin } from '@/lib/require-admin';

export async function POST(request: Request) {
  const admin = await requireAdmin(request);
  if (!admin.ok) {
    return NextResponse.json({ error: admin.error }, { status: admin.status });
  }

  let body: { urls?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: '請提供 JSON body' }, { status: 400 });
  }

  const urls = Array.isArray(body.urls)
    ? body.urls.filter((item): item is string => typeof item === 'string' && item.trim() !== '')
    : [];

  const managed = [...new Set(urls.filter(isManagedBlobUrl))];
  const skipped = urls.length - managed.length;

  if (managed.length === 0) {
    return NextResponse.json({ deleted: 0, skipped, urls: [] });
  }

  try {
    await del(managed, { token: process.env.BLOB_READ_WRITE_TOKEN });
    return NextResponse.json({ deleted: managed.length, skipped, urls: managed });
  } catch (error: unknown) {
    return NextResponse.json({ error: errorMessage(error) }, { status: 500 });
  }
}
