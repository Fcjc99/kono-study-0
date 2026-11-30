package app.kono.study;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.Context;
import android.content.Intent;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.util.Base64;
import android.view.View;
import android.widget.RemoteViews;

import org.json.JSONArray;
import org.json.JSONObject;

/** KONO's home-screen widget: KONO in its look (paint or evolved form) with its petpet, its meters and
 * what it would like, beside what's next up and today's count. The app writes the
 * data (src/store/nativeBridge.ts WidgetSnapshot) through KonoWidgetPlugin; this only draws it. */
public class KonoWidgetProvider extends AppWidgetProvider {
    @Override
    public void onUpdate(Context context, AppWidgetManager manager, int[] ids) {
        String json = context.getSharedPreferences(KonoWidgetPlugin.PREFS, Context.MODE_PRIVATE).getString(KonoWidgetPlugin.SNAPSHOT, null);
        for (int id : ids) manager.updateAppWidget(id, views(context, json));
    }

    static RemoteViews views(Context context, String json) {
        RemoteViews v = new RemoteViews(context.getPackageName(), R.layout.kono_widget);
        Intent open = new Intent(context, MainActivity.class);
        v.setOnClickPendingIntent(R.id.kono_widget_root, PendingIntent.getActivity(context, 0, open, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE));
        int[] lines = {R.id.kono_widget_next1, R.id.kono_widget_next2, R.id.kono_widget_next3};
        try {
            if (json == null) throw new IllegalStateException("no data yet");
            JSONObject s = new JSONObject(json);
            JSONObject today = s.getJSONObject("today"), kono = s.getJSONObject("kono");
            v.setTextViewText(R.id.kono_widget_count, today.getInt("done") + " done · " + today.getInt("left") + " left");
            JSONArray next = s.getJSONArray("next");
            for (int i = 0; i < lines.length; i++) {
                v.setTextViewText(lines[i], i < next.length() ? next.getJSONObject(i).getString("title") : (i == 0 ? "All caught up 🎉" : ""));
            }
            v.setTextViewText(R.id.kono_widget_kono, (kono.getBoolean("asleep") ? "😴 " : "🍵 ") + kono.getString("line"));
            // KONO as a pet (fields added later; all optional).
            Bitmap art = bitmap(kono.optString("art", null)), pet = bitmap(kono.optString("petArt", null));
            if (art != null) v.setImageViewBitmap(R.id.kono_widget_img, art); else v.setImageViewResource(R.id.kono_widget_img, R.mipmap.ic_launcher);
            if (pet != null) { v.setImageViewBitmap(R.id.kono_widget_pet, pet); v.setViewVisibility(R.id.kono_widget_pet, View.VISIBLE); }
            else v.setViewVisibility(R.id.kono_widget_pet, View.GONE);
            String form = kono.optString("form", ""), stage = kono.optString("stage", "");
            v.setTextViewText(R.id.kono_widget_stage, !form.isEmpty() && !"null".equals(form) ? form + (stage.isEmpty() ? "" : " · " + stage) : (stage.isEmpty() ? "KONO" : stage));
            v.setProgressBar(R.id.kono_widget_full, 100, kono.optInt("full", 0), false);
            v.setProgressBar(R.id.kono_widget_happy, 100, kono.optInt("happy", 0), false);
            JSONObject need = kono.optJSONObject("need");
            if (need != null) { v.setTextViewText(R.id.kono_widget_need, need.optString("icon", "")); v.setViewVisibility(R.id.kono_widget_need, View.VISIBLE); }
            else v.setViewVisibility(R.id.kono_widget_need, View.GONE);
        } catch (Exception e) {
            v.setTextViewText(R.id.kono_widget_count, "");
            v.setTextViewText(lines[0], "Open KONO once to set up this widget.");
            v.setTextViewText(lines[1], "");
            v.setTextViewText(lines[2], "");
            v.setTextViewText(R.id.kono_widget_kono, "");
            v.setImageViewResource(R.id.kono_widget_img, R.mipmap.ic_launcher);
            v.setViewVisibility(R.id.kono_widget_pet, View.GONE);
            v.setViewVisibility(R.id.kono_widget_need, View.GONE);
            v.setTextViewText(R.id.kono_widget_stage, "");
        }
        return v;
    }

    /** A base64 PNG from the app (KONO's or its petpet's picture), or null. */
    static Bitmap bitmap(String base64) {
        if (base64 == null || base64.isEmpty() || "null".equals(base64)) return null;
        try {
            byte[] bytes = Base64.decode(base64, Base64.DEFAULT);
            return BitmapFactory.decodeByteArray(bytes, 0, bytes.length);
        } catch (IllegalArgumentException e) {
            return null;
        }
    }
}
