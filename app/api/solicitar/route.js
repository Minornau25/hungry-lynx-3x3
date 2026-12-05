import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
);

export async function POST(request) {
  try {
    const { empleado, confirmadoExtra } = await request.json();

    if (!empleado || !empleado.trim()) {
      return NextResponse.json({ error: 'Debes indicar tu nombre de empleado.' }, { status: 400 });
    }

    const nombreLimpio = empleado.trim();
    // Fecha actual en formato YYYY-MM-DD (zona horaria España)
    const hoy = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Europe/Madrid',
    }).format(new Date());

    // 1. Comprobar si ya solicitó hoy (sin distinguir mayúsculas/minúsculas)
    const { data: hoyRegistros, error: errorConsulta } = await supabase
      .from('solicitudes_3x3')
      .select('id')
      .ilike('empleado_nombre', nombreLimpio)
      .eq('fecha_dia', hoy);

    if (errorConsulta) throw errorConsulta;

    const yaSolicitoHoy = hoyRegistros.length > 0;

    // 2. Si ya solicitó hoy y no aceptó pagar $230, pedir confirmación
    if (yaSolicitoHoy && !confirmadoExtra) {
      return NextResponse.json({
        requiereConfirmacion: true,
      });
    }

    // 3. Guardar solicitud en Supabase
    const costo = yaSolicitoHoy ? 230 : 0;
    const { error: errorInsert } = await supabase
      .from('solicitudes_3x3')
      .insert({
        empleado_nombre: nombreLimpio,
        fecha_dia: hoy,
        es_extra: yaSolicitoHoy,
        costo,
      });

    if (errorInsert) throw errorInsert;

    // 4. Obtener el total de 3x3 solicitados y la suma de deuda del empleado
    const { data: historial, error: errorHistorial } = await supabase
      .from('solicitudes_3x3')
      .select('costo')
      .ilike('empleado_nombre', nombreLimpio);

    if (errorHistorial) throw errorHistorial;

    const totalSolicitados = historial.length;
    const deudaAcumulada = historial.reduce((acc, item) => acc + Number(item.costo), 0);

    // 5. Enviar Webhook a Discord con estética Hungry Lynx
    await fetch(process.env.DISCORD_WEBHOOK_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        username: 'HUNGRY LYNX • 3X3',
        embeds: [
          {
            title: yaSolicitoHoy ? '⚠️ SOLICITUD 3X3 EXTRA ($230)' : '✅ SOLICITUD 3X3 DIARIO',
            color: yaSolicitoHoy ? 16716918 : 65535, // Rosa neón si es extra, Cian si es diario
            fields: [
              { name: 'Empleado', value: nombreLimpio, inline: true },
              { name: 'Cargo aplicado', value: `$${costo} USD`, inline: true },
              { name: '3x3 acumulados', value: `${totalSolicitados}`, inline: true },
              { name: 'Suma total histórica', value: `$${deudaAcumulada} USD`, inline: true },
            ],
            timestamp: new Date().toISOString(),
          },
        ],
      }),
    });

    return NextResponse.json({
      ok: true,
      totalSolicitados,
      deudaAcumulada,
      mensaje: yaSolicitoHoy
        ? `3x3 extra registrado con cargo de $230 USD.`
        : `3x3 diario gratuito registrado correctamente.`,
    });
  } catch (err) {
    return NextResponse.json({ error: 'Error interno al procesar la solicitud.' }, { status: 500 });
  }
}