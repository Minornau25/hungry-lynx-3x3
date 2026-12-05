import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

export async function POST(request) {
  try {
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    const webhookUrl = process.env.DISCORD_WEBHOOK_URL;

    if (!supabaseUrl || !supabaseKey) {
      return NextResponse.json(
        { error: 'Faltan variables de Supabase en Vercel.' },
        { status: 500 }
      );
    }

    const supabase = createClient(supabaseUrl, supabaseKey);
    const { empleado, confirmadoExtra } = await request.json();

    if (!empleado || !empleado.trim()) {
      return NextResponse.json(
        { error: 'Debes indicar tu nombre de empleado.' },
        { status: 400 }
      );
    }

    const nombreLimpio = empleado.trim();
    const hoy = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Europe/Madrid',
    }).format(new Date());

    // 1. Comprobar si ya solicitó hoy
    const { data: hoyRegistros, error: errorConsulta } = await supabase
      .from('solicitudes_3x3')
      .select('id')
      .ilike('empleado_nombre', nombreLimpio)
      .eq('fecha_dia', hoy);

    if (errorConsulta) {
      return NextResponse.json(
        { error: `Error consultando Supabase: ${errorConsulta.message}` },
        { status: 500 }
      );
    }

    const yaSolicitoHoy = (hoyRegistros || []).length > 0;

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

    if (errorInsert) {
      return NextResponse.json(
        { error: `Error guardando en Supabase: ${errorInsert.message}` },
        { status: 500 }
      );
    }

    // 4. Obtener total de 3x3 solicitados y suma de deuda del empleado
    const { data: historial, error: errorHistorial } = await supabase
      .from('solicitudes_3x3')
      .select('costo')
      .ilike('empleado_nombre', nombreLimpio);

    if (errorHistorial) {
      return NextResponse.json(
        { error: `Error leyendo historial: ${errorHistorial.message}` },
        { status: 500 }
      );
    }

    const totalSolicitados = (historial || []).length;
    const deudaAcumulada = (historial || []).reduce(
      (acc, item) => acc + Number(item.costo || 0),
      0
    );

    // 5. Enviar Webhook a Discord
    if (webhookUrl) {
      const discordRes = await fetch(webhookUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username: 'HUNGRY LYNX • 3X3',
          embeds: [
            {
              title: yaSolicitoHoy ? '⚠️ SOLICITUD 3X3 EXTRA ($230)' : '✅ SOLICITUD 3X3 DIARIO',
              color: yaSolicitoHoy ? 16716918 : 65535,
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

      if (!discordRes.ok) {
        const discordTexto = await discordRes.text();
        return NextResponse.json(
          { error: `Error enviando a Discord (${discordRes.status}): ${discordTexto}` },
          { status: 500 }
        );
      }
    }

    return NextResponse.json({
      ok: true,
      totalSolicitados,
      deudaAcumulada,
      mensaje: yaSolicitoHoy
        ? '3x3 extra registrado con cargo de $230 USD.'
        : '3x3 diario gratuito registrado correctamente.',
    });
  } catch (err) {
    return NextResponse.json(
      { error: `Error inesperado: ${err?.message || 'fallo desconocido'}` },
      { status: 500 }
    );
  }
}