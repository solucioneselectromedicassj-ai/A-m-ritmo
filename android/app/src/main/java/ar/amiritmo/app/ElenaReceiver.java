package ar.amiritmo.app;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Build;
import org.json.JSONArray;
import org.json.JSONObject;

/**
 * Recibe avisos de Elena (el asistente de voz de la persona): "ya tomé agua", "ya caminé N minutos".
 * Solo se aceptan si los manda la app ar.elena.asistente (Android 14 o más: getSentFromPackage, no se puede falsear).
 * Se guardan en el teléfono y la app los suma al abrirse o volver al frente. Nada sale del dispositivo
 * y Elena no puede leer ningún registro: solo dejar estos avisos.
 */
public class ElenaReceiver extends BroadcastReceiver {
    static final String ACCION = "ar.amiritmo.app.ELENA_MARCAR";
    static final String PREFS = "elena_pendientes";
    static final String CLAVE = "lista";
    static final String ELENA = "ar.elena.asistente";

    @Override
    public void onReceive(Context ctx, Intent intent) {
        if (intent == null || !ACCION.equals(intent.getAction())) return;
        if (Build.VERSION.SDK_INT < 34 || !ELENA.equals(getSentFromPackage())) return;
        String tipo = intent.getStringExtra("tipo");
        String id = intent.getStringExtra("id");
        int valor = intent.getIntExtra("valor", 0);
        if (tipo == null || id == null || !("agua".equals(tipo) || "actividad".equals(tipo) || "rutina".equals(tipo))) return;
        if (!id.matches("[\\w.-]{6,40}")) return;
        String detalle = intent.getStringExtra("detalle");
        try {
            synchronized (ElenaReceiver.class) {
                SharedPreferences sp = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
                JSONArray lista = new JSONArray(sp.getString(CLAVE, "[]"));
                if (lista.length() >= 20) return;
                JSONObject o = new JSONObject().put("id", id).put("tipo", tipo).put("valor", valor).put("ts", System.currentTimeMillis());
                if (detalle != null) o.put("detalle", detalle.length() > 40 ? detalle.substring(0, 40) : detalle);
                lista.put(o);
                sp.edit().putString(CLAVE, lista.toString()).apply();
            }
        } catch (Exception e) { /* si algo falla, no se anota nada */ }
        MainActivity.avisarElena();
    }

    /** Devuelve lo pendiente y lo vacía. */
    static String tomar(Context ctx) {
        synchronized (ElenaReceiver.class) {
            SharedPreferences sp = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
            String s = sp.getString(CLAVE, "[]");
            sp.edit().remove(CLAVE).apply();
            return s;
        }
    }
}
