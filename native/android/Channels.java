package com.noor.islam;

import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.content.Context;
import android.os.Build;

/** قنوات الإشعارات الثلاث: تظهر مفعّلة في إعدادات التطبيق > الإشعارات. */
final class Channels {
    static final String ADHAN = "noor_adhan_v2";
    static final String PRE = "noor_pre_v2";
    static final String SALAWAT = "noor_salawat_v2";
    static final String FALLBACK = "noor_fallback_v2";

    private Channels() {}

    static void ensure(Context c) {
        if (Build.VERSION.SDK_INT < 26) return;
        NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
        // 10.9.3: قنوات v2 بأهمية عالية (القنوات القديمة بأهمية افتراضية يحتفظ النظام بإعدادها فتُحذف)
        for (String old : new String[]{"noor_adhan", "noor_pre", "noor_salawat", "noor_fallback"}) { try { nm.deleteNotificationChannel(old); } catch (Exception ignored) {} }
        make(nm, ADHAN, "الأذان", "إشعار وقت الأذان وتشغيل صوته", true);
        make(nm, PRE, "التذكير قبل الأذان", "تنبيه قبل موعد الأذان بعشر دقائق", false);
        NotificationChannel fb = new NotificationChannel(FALLBACK, "تنبيهات احتياطية", NotificationManager.IMPORTANCE_HIGH);
        fb.setDescription("تظهر فقط إذا منع النظام تشغيل الصوت من الخلفية");
        fb.setLockscreenVisibility(android.app.Notification.VISIBILITY_PUBLIC);
        nm.createNotificationChannel(fb);
        make(nm, SALAWAT, "الصلاة على النبي ﷺ", "تذكير الصلاة على النبي في فترات منتظمة", true);
    }

    private static void make(NotificationManager nm, String id, String name, String desc, boolean silent) {
        NotificationChannel ch = new NotificationChannel(id, name, NotificationManager.IMPORTANCE_HIGH);
        ch.setDescription(desc);
        ch.setLockscreenVisibility(android.app.Notification.VISIBILITY_PUBLIC);
        ch.enableVibration(!silent);
        if (silent) ch.setSound(null, null); // الصوت يُشغَّل من خدمة الصوت نفسها
        nm.createNotificationChannel(ch);
    }

    static String forKind(String kind) {
        if ("adhan".equals(kind)) return ADHAN;
        if ("pre".equals(kind)) return PRE;
        return SALAWAT;
    }
}
