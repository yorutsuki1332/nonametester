import { put } from '@vercel/blob';
import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/require-admin';
import { errorMessage } from '@/lib/errors';

export async function POST(request: Request) {
  const admin = await requireAdmin(request);
  if (!admin.ok) {
    return NextResponse.json({ error: admin.error }, { status: admin.status });
  }

  const filename = new URL(request.url).searchParams.get('filename');
  if (!filename) {
    return NextResponse.json({ error: '請提供檔名' }, { status: 400 });
  }

  if (!filename.startsWith('products/')) {
    return NextResponse.json({ error: '檔名路徑不允許' }, { status: 400 });
  }

  if (!request.body) {
    return NextResponse.json({ error: '缺少檔案內容' }, { status: 400 });
  }

  try {
    const blob = await put(filename, request.body, {
      access: 'public',
    });
    return NextResponse.json(blob);
  } catch (error: unknown) {
    return NextResponse.json({ error: errorMessage(error) }, { status: 500 });
  }
}
