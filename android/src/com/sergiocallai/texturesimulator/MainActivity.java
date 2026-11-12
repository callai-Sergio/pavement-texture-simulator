package com.sergiocallai.texturesimulator;

import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

/** Mostra a página do simulador (assets/index.html) numa WebView. Nada vem da internet. */
public class MainActivity extends Activity {
    private static final String PAGINA = "file:///android_asset/index.html";
    private WebView web;

    @Override
    protected void onCreate(Bundle estado) {
        super.onCreate(estado);
        web = new WebView(this);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);          // a página é toda JavaScript (WebGL e modelos)
        s.setDomStorageEnabled(true);
        s.setAllowFileAccess(true);            // só para ler a própria página dos assets
        s.setAllowContentAccess(false);
        s.setBuiltInZoomControls(false);
        s.setSupportZoom(false);
        web.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest pedido) {
                Uri uri = pedido.getUrl();
                if ("file".equals(uri.getScheme())) return false;        // a própria página (com ?aba=...)
                try { startActivity(new Intent(Intent.ACTION_VIEW, uri)); } catch (Exception e) { /* sem navegador */ }
                return true;                                             // links de fora (licença) abrem no navegador
            }
        });
        setContentView(web);
        if (estado == null) web.loadUrl(PAGINA);
        else web.restoreState(estado);
    }

    @Override
    protected void onSaveInstanceState(Bundle estado) {
        super.onSaveInstanceState(estado);
        web.saveState(estado);
    }

    @Override
    protected void onPause() { super.onPause(); web.onPause(); }

    @Override
    protected void onResume() { super.onResume(); web.onResume(); }

    @Override
    protected void onDestroy() { web.destroy(); super.onDestroy(); }
}
