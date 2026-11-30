package com.dwaya.app;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.graphics.Color;
import android.os.Build;

import com.facebook.react.bridge.ReactApplicationContext;
import com.facebook.react.bridge.ReactContextBaseJavaModule;
import com.facebook.react.bridge.ReactMethod;

public class FcmNotificationChannelModule extends ReactContextBaseJavaModule {

  public static final String CHANNEL_ID = "dwaya_rappels";

  public FcmNotificationChannelModule(ReactApplicationContext context) {
    super(context);
  }

  @Override
  public String getName() {
    return "DwayaFcmChannel";
  }

  /**
   * CANAL IMPORTANCE_HIGH : son + vibration + affichage sur ecran verrouille.
   * La creation est idempotente : Android ignore une recreation a identifiant egal.
   */
  @ReactMethod
  public void createRappelChannel() {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return;

    NotificationManager manager =
        (NotificationManager) getReactApplicationContext().getSystemService(NotificationManager.class);
    if (manager == null) return;
    if (manager.getNotificationChannel(CHANNEL_ID) != null) return;

    NotificationChannel channel = new NotificationChannel(
        CHANNEL_ID,
        "Rappels de prise",
        NotificationManager.IMPORTANCE_HIGH);

    channel.setDescription("Rappels de prise de medicaments");
    channel.enableVibration(true);
    channel.setVibrationPattern(new long[] {0, 300, 200, 300});
    channel.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
    channel.enableLights(true);
    channel.setLightColor(Color.RED);

    manager.createNotificationChannel(channel);
  }
}
