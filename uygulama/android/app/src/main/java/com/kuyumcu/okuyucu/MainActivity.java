package com.kuyumcu.okuyucu;

import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override public void onCreate(android.os.Bundle savedInstanceState) {
        registerPlugin(YerelOkuyucuPlugin.class);
        registerPlugin(MobilGuncellemePlugin.class);
        super.onCreate(savedInstanceState);
        java.io.File otaDizin = new java.io.File(getFilesDir(), "ota-public");
        if (otaDizin.isDirectory() && new java.io.File(otaDizin, "index.html").isFile() && getBridge() != null) {
            getBridge().setServerBasePath(otaDizin.getAbsolutePath());
        }
    }
}
