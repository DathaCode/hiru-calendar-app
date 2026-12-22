import SwiftUI
import WidgetKit
import Capacitor

public struct CapacitorView: UIViewControllerRepresentable {
    public func makeUIViewController(context: Context) -> CAPBridgeViewController {
        HiruBridgeViewController()
    }

    public func updateUIViewController(_ vc: CAPBridgeViewController, context: Context) {}
}

/// Registers the app's own plugins. Kept in this file so the App target needs no new files.
class HiruBridgeViewController: CAPBridgeViewController {
    override func capacitorDidLoad() {
        bridge?.registerPluginInstance(WidgetBridgePlugin())
    }
}

/// Shared with the widget extension (both targets need this App Group in Signing & Capabilities).
let hiruAppGroup = "group.lk.hirutv.calendar"

/// Receives the widget snapshot from the web layer (app/src/widgets/WidgetSync.tsx)
/// and saves it where the widgets (app/ios/HiruWidgets) read it.
@objc(WidgetBridgePlugin)
public class WidgetBridgePlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "WidgetBridgePlugin"
    public let jsName = "WidgetBridge"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "update", returnType: CAPPluginReturnPromise)
    ]

    @objc func update(_ call: CAPPluginCall) {
        guard let snapshot = call.getString("snapshot"), !snapshot.isEmpty else {
            call.reject("snapshot is required")
            return
        }
        guard let defaults = UserDefaults(suiteName: hiruAppGroup) else {
            call.reject("App Group \(hiruAppGroup) is not set up for the App target")
            return
        }
        defaults.set(snapshot, forKey: "snapshot")
        WidgetCenter.shared.reloadAllTimelines()
        call.resolve()
    }
}
