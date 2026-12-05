import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
);

export async function GET(request) {
  const authHeader = request.headers.get('authorization');
  if (authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
  }

  const hace7Dias = new Date();
  hace7Dias.setDate(hace7Dias.getDate() - 7);

  const { data: registros, error } = await supabase
    .from('solicitudes_3x3')
    .select('empleado_nombre, costo')
    .gte('creado_en', hace7Dias.toISOString());

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  const resumen = {};
  for (const r of registros) {
    const clave = r.empleado_nombre.toLowerCase();
    if (!resumen[clave]) {
      resumen[clave] = { nombre: r.empleado_nombre, cantidad: 0, totalUsd: 0 };
    }
    resumen[clave].cantidad += 1;
    resumen[clave].totalUsd += Number(r.costo);
  }

  const lineas = Object.values(resumen).map(
    (d) => `• **${d.nombre}**: ${d.cantidad} solicitados — Total: **$${d.totalUsd} USD**`
  );

  await fetch(process.env.DISCORD_WEBHOOK_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      username: 'HUNGRY LYNX • RESUMEN SEMANAL',
      embeds: [
        {
          title: '📊 RESUMEN SEMANAL DE 3X3 SOLICITADOS',
          description: lineas.length > 0 ? lineas.join('\n') : 'No hubo solicitudes esta semana.',
          color: 16436245, // Amarillo dorado
          timestamp: new Date().toISOString(),
        },
      ],
    }),
  });

  return NextResponse.json({ ok: true });
}