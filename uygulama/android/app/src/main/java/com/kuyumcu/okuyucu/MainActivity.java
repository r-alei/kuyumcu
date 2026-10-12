package com.kuyumcu.okuyucu;

import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override public void onCreate(android.os.Bundle savedInstanceState) {
        registerPlugin(YerelOkuyucuPlugin.class);
        super.onCreate(savedInstanceState);
    }
}
