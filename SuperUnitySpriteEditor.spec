# -*- mode: python ; coding: utf-8 -*-


a = Analysis(
    ['backend\\dev.py'],
    pathex=[],
    binaries=[],
    datas=[('frontend', 'frontend'), ('data', 'data')],
    hiddenimports=[],
    hookspath=[],
    hooksconfig={},
    runtime_hooks=[],
    excludes=['PyQt6.Qt3D', 'PyQt6.QtBluetooth', 'PyQt6.QtMultimedia', 'PyQt6.QtMultimediaWidgets', 'PyQt6.QtQuick', 'PyQt6.QtQuickWidgets', 'PyQt6.QtQml', 'PyQt6.QtSql', 'PyQt6.QtTest', 'PyQt6.QtSensors', 'PyQt6.QtPositioning', 'PyQt6.QtLocation', 'PyQt6.QtNfc', 'PyQt6.QtWebSockets', 'PyQt6.QtXml', 'PyQt6.QtDesigner'],
    noarchive=False,
    optimize=0,
)
pyz = PYZ(a.pure)

exe = EXE(
    pyz,
    a.scripts,
    [],
    exclude_binaries=True,
    name='SuperUnitySpriteEditor',
    debug=False,
    bootloader_ignore_signals=False,
    strip=False,
    upx=True,
    console=False,
    disable_windowed_traceback=False,
    argv_emulation=False,
    target_arch=None,
    codesign_identity=None,
    entitlements_file=None,
    version='data\\version.txt',
    icon=['data\\icon.ico'],
)
coll = COLLECT(
    exe,
    a.binaries,
    a.datas,
    strip=False,
    upx=True,
    upx_exclude=[],
    name='SuperUnitySpriteEditor',
)
