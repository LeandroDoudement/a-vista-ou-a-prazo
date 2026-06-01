import { NextResponse } from "next/server";

interface BCBResponse {
  data: string;
  valor: string;
}

interface AwesomeAPIResponse {
  USDBRL: {
    bid: string;
  };
}

export async function GET() {
  try {
    const [cdiRes, usdRes] = await Promise.all([
      fetch(
        "https://api.bcb.gov.br/dados/serie/bcdata.sgs.12/dados/ultimos/1?formato=json",
        { next: { revalidate: 3600 } }
      ),
      fetch("https://economia.awesomeapi.com.br/json/last/USD-BRL", {
        next: { revalidate: 300 },
      }),
    ]);

    let cdiAnual = 14.15;
    if (cdiRes.ok) {
      const cdiData: BCBResponse[] = await cdiRes.json();
      if (cdiData.length > 0) {
        const taxaDiaria = parseFloat(cdiData[0].valor);
        cdiAnual = (Math.pow(1 + taxaDiaria / 100, 252) - 1) * 100;
      }
    }

    let usdBrl = 5.0;
    if (usdRes.ok) {
      const usdData: AwesomeAPIResponse = await usdRes.json();
      usdBrl = parseFloat(usdData.USDBRL.bid);
    }

    return NextResponse.json({
      cdiAnual: Math.round(cdiAnual * 100) / 100,
      usdBrl: Math.round(usdBrl * 100) / 100,
      fetchedAt: new Date().toISOString(),
    });
  } catch {
    return NextResponse.json(
      { cdiAnual: 14.15, usdBrl: 5.0, fetchedAt: null },
      { status: 200 }
    );
  }
}
