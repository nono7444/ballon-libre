# Projet iOS genere par Capacitor : plein ecran, pas de defilement, gestes systeme en deux temps au bord de l'ecran.
import re, sys
f = 'ios/App/App/AppDelegate.swift'; s = open(f).read()
if 'import Capacitor' not in s: s = s.replace('import UIKit', 'import UIKit\nimport Capacitor', 1)
s += '''
class JeuViewController: CAPBridgeViewController {
    override var prefersStatusBarHidden: Bool { return true }
    override var prefersHomeIndicatorAutoHidden: Bool { return false }
    override var preferredScreenEdgesDeferringSystemGestures: UIRectEdge { return .all }
    override func viewDidLoad() {
        super.viewDidLoad()
        webView?.scrollView.isScrollEnabled = false
        webView?.scrollView.showsVerticalScrollIndicator = false
        webView?.scrollView.showsHorizontalScrollIndicator = false
        UIApplication.shared.isIdleTimerDisabled = true
    }
}
'''
open(f, 'w').write(s)
b = 'ios/App/App/Base.lproj/Main.storyboard'; t = open(b).read()
t2, n = re.subn(r'customClass="CAPBridgeViewController" customModule="Capacitor"( customModuleProvider="\w+")?', 'customClass="JeuViewController" customModule="App" customModuleProvider="target"', t)
if n != 1: sys.exit('storyboard : controleur introuvable')
open(b, 'w').write(t2); print('projet iOS patche')
