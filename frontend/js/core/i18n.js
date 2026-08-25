// ============================================================================
// --- frontend/js/core/i18n.js ---
//
// ROLE: Global Localization & Translation Dictionary
//
// DESCRIPTION:
// Centralized multi-language dictionary (English and Russian) with reactive DOM 
// binding for data-t and tooltip data-t-title attributes.
//
// FUNCTIONS & EXPORTS:
// 1. setLanguage(langCode)
//    Switches the active language dictionary and re-evaluates all DOM bindings.
//
// 2. initI18n()
//    Scans DOM nodes for data-t and data-t-title attributes and inserts translations.
// ============================================================================

export const dicts = {
    en: {
        notify: {
            fileNotFound: 'Image not found on disk. Closing tab.',
            imageUpdated: 'Image updated from external editor.',
            metaSaved: 'Meta file saved successfully.',
            saveError: 'Save error: ',
            fileRefreshed: 'File refreshed from disk.',
            reverted: 'Reverted to initial state.',
            sysDialog: 'Opening system dialog.',
            editorOpened: 'Opened in external editor.',
            editorError: 'Editor error: ',
            editorSaved: 'Editor path configured.',
            dialogError: 'Dialog error: ',
            editorReset: 'Restored system default editor.',
            forging: 'Forging meta...',
            forgeSuccess: 'Meta file successfully forged.'
        },
        ui: {
            lblOsDefault: 'OS Default',
            lblSysDefault: 'System default application',
            btnOpen: 'Open',
            btnEdit: 'Edit',
            lblDefaultEditor: 'Default Editor',
            btnBrowse: 'Browse...',
            btnReset: 'Reset',
            btnOpenWith: 'Open with OS Menu (Once)',
            btnLoad: 'Load',
            btnRevert: 'Revert',
            btnRefresh: 'Refresh',
            btnSave: 'Save',
            btnToAnimator: 'To Animator',
            btnSlice: 'Slice',
            lblSliceOnImport: 'Slice On Import',
            lblType: 'Type',
            lblPixelSize: 'Pixel Size',
            lblOffset: 'Offset',
            lblPadding: 'Padding',
            lblColRow: 'Column & Row',
            lblKeepEmpty: 'Keep Empty Rects',
            lblPivot: 'Pivot',
            lblNormalized: 'Normalized',
            lblPixels: 'Pixels',
            lblMethod: 'Method',
            btnExecuteSlice: 'Slice',
            lblSprites: 'Sprites',
            btnAdd: 'Add',
            btnLockNames: '🔒Name',
            btnLockRects: '🔒Rect',
            btnLockBorders: '🔒Borders',
            btnLockPivots: '🔒Pivots',
            lblLabels: 'Labels',
            lblOrder: 'Order',
            lblSnap: 'Snap',
            lblEnableView: 'Show Grid',
            lblColor: 'Color',
            lblWidth: 'Width',
            homeRecentFiles: 'Recent Files',
            homeShortcutsTitle: 'Shortcuts & Controls',
            scPan: 'Pan Canvas',
            scZoom: 'Zoom View',
            scSelect: 'Select / Move / Resize',
            scMultiSelect: 'Multi-Select',
            scSelectAll: 'Select All',
            scDelete: 'Delete Selected',
            scForceDraw: 'Force Draw / 9-Slice',
            scSave: 'Save Meta File',
            scUndo: 'Undo',
            scRedo: 'Redo',
            appTitle: 'Super Unity Sprite Editor',
            homeOpenSprites: 'Open Sprites',
            homeLoadSprites: 'Load Sprites',
            homeRecoverSession: 'Recover Session',
            homeHint: 'Drop PNG files here to start working',
            dropMsg: 'Drop files here',
            forgeTitle: 'Meta file not found',
            forgeSub: 'Create a new valid .meta file for this texture?',
            btnForgeDo: 'Forge .meta',
            btnCancel: 'Cancel',
            animTitle: 'Animator Preview',
            lblFPS: 'FPS',
            lblZoom: 'Zoom',
            lblDegs: 'Deg/s',
            lblFrame: 'Frame',
            spriteTitle: 'Sprite',
            btnFit: 'Fit',
            btnTrim: 'Trim',
            propName: 'Name',
            propRect: 'Rect',
            propBorder: 'Border',
            propPivot: 'Pivot',
            propLock: 'Lock',
            propAlignment: 'Position',
            gifTitle: 'GIF Unpacking',
            gifSub: 'Found X frames',
            gifDir: 'Direction:',
            gifCols: 'Columns:',
            btnGifUnpack: 'Build Sheet',
            optAuto: 'Automatic',
            optGridSize: 'Grid By Cell Size',
            optGridCount: 'Grid By Cell Count',
            optCenter: 'Center',
            optTopLeft: 'Top Left',
            optTopCenter: 'Top Center',
            optTopRight: 'Top Right',
            optLeftCenter: 'Left Center',
            optRightCenter: 'Right Center',
            optBottomLeft: 'Bottom Left',
            optBottomCenter: 'Bottom Center',
            optBottomRight: 'Bottom Right',
            optCustom: 'Custom',
            optDelete: 'Delete Existing',
            optSafe: 'Safe',
            optHorizontal: 'Horizontal',
            optVertical: 'Vertical',
            tips: {
                home: 'Home Screen',
                open: 'Open Image Files',
                
                edit: 'Left Click: Edit | Right Click: Settings',
                browse: 'Browse for executable',
                reset: 'Reset to OS default',
                openWith: 'Open using OS dialog',
                revert: 'Revert to initial state',
                refresh: 'Pull data from disk',
                save: 'Save to .meta',
                toAnimator: 'Send selected frames to Animator',
                slice: 'Open Slicer Menu',
                pivotUnit: 'Toggle Pivot Unit',
                executeSlice: 'Execute Slicing',
                add: 'Allow Slice Creation',
                alpha: 'Show Alpha Channel',
                labels: 'Toggle Slice Labels',
                order: 'Toggle Slice Order Indices',
                snap: 'Toggle Grid Snapping',
                gridSettings: 'Open Grid Settings',
                lockNames: 'Lock Name Editing',
                lockRects: 'Lock Rect Selection & Movement',
                lockBorders: 'Lock Border Editing',
                lockPivots: 'Lock Pivot Editing',
                homeOpen: 'Open Sprite Files',
                load: 'Load files via browser', 
                webDisabled: 'Not available in Web Mode',
                homeRecover: 'Recover Previous Session',
                forgeDo: 'Create a new .meta file',
                forgeCancel: 'Cancel forging',
                animClose: 'Close',
                animPrev: 'Previous Frame',
                animPlay: 'Play/Pause Animation',
                animRotate: 'Rotate Test',
                animNext: 'Next Frame',
                btnFit: 'Fit Bounding Box to Pixels',
                btnTrim: 'Trim Transparent Pixels',
                gifCancel: 'Cancel GIF Unpacking',
                gifUnpack: 'Unpack GIF to Sprite Sheet',
                gridShow: 'Toggle grid visibility',
                gridColor: 'Set grid line color',
                gridWidth: 'Set grid line width'
            }
        }
    },
    ru: {
        notify: {
            fileNotFound: 'Изображение не найдено. Закрываем вкладку.',
            imageUpdated: 'Изображение обновлено из внешнего редактора.',
            metaSaved: 'Успешно сохранено в .meta',
            saveError: 'Ошибка сохранения: ',
            fileRefreshed: 'Файл обновлен с диска.',
            reverted: 'Откат к началу сессии выполнен!',
            sysDialog: 'Вызов системного меню выбора.',
            editorOpened: 'Открыто в редакторе.',
            editorError: 'Ошибка редактора: ',
            editorSaved: 'Путь к редактору сохранен.',
            dialogError: 'Ошибка диалога: ',
            editorReset: 'Настройки редактора сброшены.',
            forging: 'Создание meta-файла...',
            forgeSuccess: 'Meta-файл успешно выкован.'
        },
        ui: {
            lblOsDefault: 'По умолчанию',
            lblSysDefault: 'Системное приложение по умолчанию',
            btnOpen: 'Открыть',
            btnEdit: 'Редактор',
            lblDefaultEditor: 'Редактор по умолчанию',
            btnBrowse: 'Обзор...',
            btnReset: 'Сбросить',
            btnOpenWith: 'Открыть через меню ОС (1 раз)',
            
            btnRevert: 'Откатить',
            btnLoad: 'Загрузить',
            btnRefresh: 'Обновить',
            
            btnSave: 'Сохранить',
            btnToAnimator: 'В Аниматор',
            btnSlice: 'Нарезка',
            lblSliceOnImport: 'Резать при импорте',
            lblType: 'Тип',
            lblPixelSize: 'Размер (Пиксели)',
            lblOffset: 'Отступ',
            lblPadding: 'Интервал',
            lblColRow: 'Колонки и Строки',
            lblKeepEmpty: 'Оставить пустые',
            lblPivot: 'Пивот',
            lblNormalized: 'Нормализ.',
            lblPixels: 'Пиксели',
            lblMethod: 'Метод',
            btnExecuteSlice: 'Нарезать',
            lblSprites: 'Спрайты',
            btnAdd: 'Создание',
            btnLockNames: '🔒Имя',
            btnLockRects: '🔒Квадрат',
            btnLockBorders: '🔒Рамки',
            btnLockPivots: '🔒Пивоты',
            lblLabels: 'Имена',
            lblOrder: 'Индексы',
            lblSnap: 'Привязка',
            lblEnableView: 'Показать сетку',
            lblColor: 'Цвет',
            lblWidth: 'Толщина',
            homeRecentFiles: 'Недавние файлы',
            homeShortcutsTitle: 'Горячие клавиши',
            scPan: 'Панорамирование',
            scZoom: 'Масштаб (Зум)',
            scSelect: 'Выбор / Смещение / Ресайз',
            scMultiSelect: 'Мультивыделение',
            scSelectAll: 'Выделить все',
            scDelete: 'Удалить выбранные',
            scForceDraw: 'Рисовать поверх / Рамка',
            scSave: 'Сохранить .meta',
            scUndo: 'Отменить',
            scRedo: 'Повторить',
            appTitle: 'Super Unity Sprite Editor',
            homeOpenSprites: 'Открыть спрайты',
            homeLoadSprites: 'Загрузить спрайты',
            homeRecoverSession: 'Восстановить сессию',
            homeHint: 'Перетащите PNG файлы сюда',
            dropMsg: 'Бросайте файлы',
            forgeTitle: 'Meta-файл не найден',
            forgeSub: 'Создать новый валидный .meta файл для этой текстуры?',
            btnForgeDo: 'Выковать .meta',
            btnCancel: 'Отмена',
            animTitle: 'Превью Анимации',
            lblFPS: 'FPS',
            lblZoom: 'Масштаб',
            lblDegs: 'Град/с',
            lblFrame: 'Кадр',
            spriteTitle: 'Спрайт',
            btnFit: 'Подогнать',
            btnTrim: 'Обрезать',
            propName: 'Имя',
            propRect: 'Квадрат',
            propBorder: 'Рамка',
            propPivot: 'Пивот',
            propLock: 'Замок',
            propAlignment: 'Позиция',
            gifTitle: 'Распаковка GIF',
            gifSub: 'Обнаружено X кадров',
            gifDir: 'Направление:',
            gifCols: 'Колонок:',
            btnGifUnpack: 'Собрать Sheet',
            optAuto: 'Автоматически',
            optGridSize: 'По размеру ячейки',
            optGridCount: 'По количеству ячеек',
            optCenter: 'Центр',
            optTopLeft: 'Верх-Лево',
            optTopCenter: 'Верх-Центр',
            optTopRight: 'Верх-Право',
            optLeftCenter: 'Лево-Центр',
            optRightCenter: 'Право-Центр',
            optBottomLeft: 'Низ-Лево',
            optBottomCenter: 'Низ-Центр',
            optBottomRight: 'Низ-Право',
            optCustom: 'Свой',
            optDelete: 'Удалить старые',
            optSafe: 'Безопасный',
            optHorizontal: 'Горизонтально',
            optVertical: 'Вертикально',
            tips: {
                home: 'Главный экран',
                open: 'Открыть файлы изображений',
                edit: 'ЛКМ: Открыть в редакторе | ПКМ: Настройки',
                browse: 'Выбрать исполняемый файл',
                reset: 'Сбросить на системный',
                openWith: 'Открыть через диалог ОС',
                revert: 'Откатить к начальному состоянию',
                
                refresh: 'Подтянуть данные с диска',
                save: 'Сохранить в .meta',
                toAnimator: 'Отправить выделенные кадры в Аниматор',
                slice: 'Открыть меню нарезки',
                pivotUnit: 'Переключить единицы пивота',
                executeSlice: 'Выполнить нарезку',
                add: 'Разрешить создание слайсов',
                alpha: 'Показать альфа-канал',
                labels: 'Вкл/выкл имена слайсов',
                order: 'Вкл/выкл индексы слайсов',
                snap: 'Привязка к сетке',
                gridSettings: 'Настройки сетки',
                lockNames: 'Заблокировать изменение имен',
                lockRects: 'Заблокировать движение и выделение',
                lockBorders: 'Заблокировать редактирование рамок',
                lockPivots: 'Заблокировать редактирование пивотов',
                homeOpen: 'Открыть файлы спрайтов',
                load: 'Загрузить файлы через браузер', 
                webDisabled: 'Недоступно в Web-версии', 
                homeRecover: 'Восстановить предыдущую сессию',
                forgeDo: 'Создать новый .meta файл',
                forgeCancel: 'Отменить создание',
                animClose: 'Закрыть',
                animPrev: 'Предыдущий кадр',
                animPlay: 'Воспроизведение/Пауза',
                animRotate: 'Тест вращения',
                animNext: 'Следующий кадр',
                btnFit: 'Подогнать рамку по пикселям',
                btnTrim: 'Обрезать прозрачные пиксели',
                gifCancel: 'Отменить распаковку GIF',
                gifUnpack: 'Собрать спрайт-лист из GIF',
                gridShow: 'Вкл/выкл видимость сетки',
                gridColor: 'Задать цвет линий сетки',
                gridWidth: 'Задать толщину линий сетки'
            }
        }
    }
};

export let t = dicts.en;


export function setLanguage(langCode) {
    if (dicts[langCode]) {
        t = dicts[langCode];
        initI18n();
    }
}

export function initI18n() {

    document.querySelectorAll('[data-t]').forEach(el => {
        const path = el.getAttribute('data-t');
        const value = getValueByPath(t, path);
        if (value) {
            el.textContent = value;
        }
    });


    document.querySelectorAll('[data-t-title]').forEach(el => {
        const path = el.getAttribute('data-t-title');
        const value = getValueByPath(t, path);
        if (value) {
            el.setAttribute('data-tooltip', value);
            el.setAttribute('title', ''); 
        }
    });

    document.querySelectorAll('[title]').forEach(el => {
        const text = el.getAttribute('title');
        if (text && text.trim() !== '') {
            el.setAttribute('data-tooltip', text);
            el.setAttribute('title', '');
        }
    });
}

function getValueByPath(obj, path) {
    return path.split('.').reduce((acc, part) => acc && acc[part], obj);
}