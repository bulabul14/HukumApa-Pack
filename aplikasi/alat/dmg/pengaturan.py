# Isi dan tampilan jendela .dmg, dibaca dmgbuild. Dipanggil oleh buat.sh.
import os.path
aplikasi = defines['aplikasi']
_sini = defines['folder']
format = 'UDZO'
files = [aplikasi]
symlinks = {'Applications': '/Applications'}
icon = os.path.join(aplikasi, 'Contents/Resources/icon.icns')  # ikon disk di meja kerja dan Finder
background = os.path.join(_sini, 'latar.png')  # latar@2x.png ikut terpakai di layar Retina
# hide_extensions sengaja tidak dipakai: tandanya ditulis ke HukumApa.app dan merusak pemeriksaan tanda tangan (codesign --strict).
window_rect = ((240, 200), (660, 440))
default_view = 'icon-view'
show_status_bar = show_tab_view = show_toolbar = show_pathbar = show_sidebar = False
arrange_by = None
icon_size = 116
text_size = 13
icon_locations = {'HukumApa.app': (170, 180), 'Applications': (490, 180)}
