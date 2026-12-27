package in.medh.field;
import com.getcapacitor.BridgeActivity;
public class MainActivity extends BridgeActivity {
 public void onCreate(android.os.Bundle state){
 super.onCreate(state);
 getOnBackPressedDispatcher().addCallback(this,new androidx.activity.OnBackPressedCallback(true){
 public void handleOnBackPressed(){
 bridge.getWebView().evaluateJavascript("window.goBack?.() || false",v->{if(!"true".equals(v))moveTaskToBack(true);});
 }
 });
 }
}
