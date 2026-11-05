package it.bridgelab.app;

import android.graphics.Color;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.webkit.WebView;
import android.widget.Button;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.ProgressBar;
import android.widget.TextView;
import com.getcapacitor.BridgeActivity;
import com.getcapacitor.WebViewListener;

/**
 * L'app carica https://bridgelab.it (server.url). Fra la fine dello splash e
 * il primo disegno della pagina, con la rete lenta, restava uno schermo vuoto
 * anche per decine di secondi: per chi guarda, «l'app non si carica».
 *
 * Qui sopra la WebView c'è un indicatore di caricamento, che sparisce appena
 * la pagina (o la schermata di errore locale) è visibile. Dopo dieci secondi
 * dice che la connessione è lenta, dopo trenta offre «Riprova». Vedi docs/adr/0002-avvio-e-splash-android.md.
 */
public class MainActivity extends BridgeActivity {

    private static final long LENTO_MS = 10_000;
    private static final long RIPROVA_MS = 30_000;

    private View copertura;
    private final Handler handler = new Handler(Looper.getMainLooper());

    @Override
    public void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        mostraCaricamento();
        bridge.addWebViewListener(new WebViewListener() {
            @Override
            public void onPageCommitVisible(WebView view, String url) {
                nascondiCaricamento();
            }

            @Override
            public void onPageLoaded(WebView webView) {
                nascondiCaricamento();
            }
        });
    }

    private void mostraCaricamento() {
        ViewGroup radice = findViewById(android.R.id.content);
        if (radice == null) return;

        LinearLayout colonna = new LinearLayout(this);
        colonna.setOrientation(LinearLayout.VERTICAL);
        colonna.setGravity(Gravity.CENTER);
        colonna.setBackgroundColor(Color.parseColor("#F5F2EB"));
        colonna.setClickable(true);

        ProgressBar ruota = new ProgressBar(this);
        colonna.addView(ruota);

        TextView testo = new TextView(this);
        testo.setText(R.string.caricamento);
        testo.setTextColor(Color.parseColor("#1A1A2E"));
        testo.setTextSize(TypedValue.COMPLEX_UNIT_SP, 16);
        testo.setGravity(Gravity.CENTER);
        testo.setPadding(48, 32, 48, 0);
        colonna.addView(testo);

        Button riprova = new Button(this);
        riprova.setText(R.string.riprova);
        riprova.setVisibility(View.GONE);
        riprova.setOnClickListener(b -> {
            riprova.setVisibility(View.GONE);
            testo.setText(R.string.caricamento);
            pianificaAvvisi(testo, riprova);
            bridge.getWebView().loadUrl(bridge.getServerUrl());
        });
        LinearLayout.LayoutParams margini = new LinearLayout.LayoutParams(
            ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        margini.topMargin = 48;
        colonna.addView(riprova, margini);

        radice.addView(colonna, new FrameLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        copertura = colonna;

        pianificaAvvisi(testo, riprova);
    }

    private void pianificaAvvisi(TextView testo, Button riprova) {
        handler.removeCallbacksAndMessages(null);
        handler.postDelayed(() -> {
            if (copertura != null) testo.setText(R.string.caricamento_lento);
        }, LENTO_MS);
        handler.postDelayed(() -> {
            if (copertura != null) riprova.setVisibility(View.VISIBLE);
        }, RIPROVA_MS);
    }

    private void nascondiCaricamento() {
        handler.removeCallbacksAndMessages(null);
        if (copertura == null) return;
        View v = copertura;
        copertura = null;
        v.animate().alpha(0f).setDuration(150).withEndAction(() -> {
            ViewGroup genitore = (ViewGroup) v.getParent();
            if (genitore != null) genitore.removeView(v);
        });
    }

    @Override
    public void onDestroy() {
        handler.removeCallbacksAndMessages(null);
        super.onDestroy();
    }
}
