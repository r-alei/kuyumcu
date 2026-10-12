import Capacitor
class MobilBridgeViewController: CAPBridgeViewController {
    override func capacitorDidLoad() { bridge?.registerPluginInstance(YerelOkuyucuPlugin()) }
}
