import { NextResponse } from 'next/server';

const TOKEN_URL =
  'https://auth.opensky-network.org/auth/realms/opensky-network/protocol/openid-connect/token';
const BASE = 'https://opensky-network.org/api';

export async function GET() {
  const clientId = process.env.OPENSKY_CLIENT_ID ?? '';
  const clientSecret = process.env.OPENSKY_CLIENT_SECRET ?? '';

  // ── Step 1: Check env vars are loaded ──────────────────────────────────────
  if (!clientId || !clientSecret) {
    return NextResponse.json({
      step: 1,
      status: 'FAIL',
      problem: 'OPENSKY_CLIENT_ID or OPENSKY_CLIENT_SECRET is missing from .env.local',
      hint: 'Restart the dev server after editing .env.local',
    });
  }

  // ── Step 2: Request an OAuth2 token ────────────────────────────────────────
  let tokenResponseStatus = 0;
  let tokenResponseBody = '';
  let accessToken: string | null = null;
  let tokenExpiresIn: number | null = null;

  try {
    const res = await fetch(TOKEN_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        grant_type: 'client_credentials',
        client_id: clientId,
        client_secret: clientSecret,
      }).toString(),
      cache: 'no-store',
    });
    tokenResponseStatus = res.status;
    tokenResponseBody = await res.text();

    if (res.ok) {
      const parsed = JSON.parse(tokenResponseBody);
      accessToken = parsed.access_token ?? null;
      tokenExpiresIn = parsed.expires_in ?? null;
    }
  } catch (e) {
    return NextResponse.json({
      step: 2,
      status: 'FAIL',
      problem: 'Network error reaching the OpenSky auth server',
      detail: String(e),
    });
  }

  if (!accessToken) {
    return NextResponse.json({
      step: 2,
      status: 'FAIL',
      problem: 'Token request failed',
      tokenHttpStatus: tokenResponseStatus,
      tokenResponseBody,
      hint:
        tokenResponseStatus === 401
          ? 'Invalid client_id or client_secret. Re-download credentials.json from your OpenSky account page.'
          : tokenResponseStatus === 400
          ? 'Bad request format. Ensure client_id and client_secret are copied correctly with no extra spaces.'
          : 'See tokenResponseBody above for details.',
    });
  }

  // ── Step 3: Test authenticated LIVE states request ─────────────────────────
  const liveResult = await testRequest(
    `${BASE}/states/all?lamin=53&lamax=54&lomin=-7&lomax=-6`,
    accessToken,
  );

  if (!liveResult.ok) {
    return NextResponse.json({
      step: 3,
      status: 'FAIL',
      problem: 'Token obtained but live states request failed',
      tokenOk: true,
      tokenExpiresIn,
      liveResult,
    });
  }

  // ── Step 4: Test authenticated HISTORICAL states request ──────────────────
  const twoHoursAgo = Math.floor(Date.now() / 1000) - 7200;
  const historicalResult = await testRequest(
    `${BASE}/states/all?time=${twoHoursAgo}&lamin=53&lamax=54&lomin=-7&lomax=-6`,
    accessToken,
  );

  const historicalOk =
    historicalResult.ok &&
    !historicalResult.bodyPreview.toLowerCase().includes('authenticate');

  return NextResponse.json({
    step: 'ALL_DONE',
    status: historicalOk ? 'ALL_GOOD' : 'PARTIAL',
    tokenOk: true,
    tokenExpiresIn,
    liveStatesOk: liveResult.ok,
    historicalStatesOk: historicalOk,
    historicalHttpStatus: historicalResult.status,
    historicalBodyPreview: historicalResult.bodyPreview,
    message: historicalOk
      ? 'Everything is working. Go ahead and run a flight search!'
      : 'Token works for live data but historical access may be restricted. ' +
        'See historicalBodyPreview for the OpenSky response.',
  });
}

async function testRequest(url: string, token: string) {
  try {
    const res = await fetch(url, {
      headers: { Authorization: `Bearer ${token}` },
      cache: 'no-store',
    });
    const text = await res.text();
    return { ok: res.ok, status: res.status, bodyPreview: text.slice(0, 300) };
  } catch (e) {
    return { ok: false, status: 0, bodyPreview: String(e) };
  }
}
