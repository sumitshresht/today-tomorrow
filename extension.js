import GObject from 'gi://GObject';
import St from 'gi://St';
import Clutter from 'gi://Clutter';
import GLib from 'gi://GLib';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import * as PanelMenu from 'resource:///org/gnome/shell/ui/panelMenu.js';
import * as PopupMenu from 'resource:///org/gnome/shell/ui/popupMenu.js';
import { Extension } from 'resource:///org/gnome/shell/extensions/extension.js';
import { StorageManager } from './storage.js';

const TodoIndicator = GObject.registerClass(
class TodoIndicator extends PanelMenu.Button {
    _init(extension) {
        super._init(0.0, 'TodoIndicator', false);
        this.extension = extension;
        this.storage = new StorageManager(extension.dir.get_path());
        
        // Panel Icon
        this.icon = new St.Icon({
            icon_name: 'checkbox-checked-symbolic',
            style_class: 'system-status-icon'
        });
        this.add_child(this.icon);

        // Dropdown styling
        this.menu.box.add_style_class_name('today-dropdown');

        this._buildUI();
        this._populateTasks();
        
        // Start Rollover Scheduler
        this.storage.scheduleRollover(() => this._populateTasks());
        
        // Focus the Today input when opened
        this.menu.connect('open-state-changed', (menu, isOpen) => {
            if (isOpen) global.stage.set_key_focus(this.todayInput);
        });
    }

    _buildUI() {
        // Main Scrolling Container
        this.scrollView = new St.ScrollView({
            style_class: 'vfade',
            hscrollbar_policy: St.PolicyType.NEVER,
            vscrollbar_policy: St.PolicyType.AUTOMATIC,
            x_expand: true,
            y_expand: true
        });
        this.scrollView.set_height(400); // Fixed max height for the list

        this.mainBox = new St.BoxLayout({ vertical: true, x_expand: true });
        this.scrollView.set_child(this.mainBox);

        // --- TODAY SECTION ---
        this.mainBox.add_child(new St.Label({ text: 'TODAY', style_class: 'task-section-header' }));
        
        this.todayTasksBox = new St.BoxLayout({ vertical: true, x_expand: true });
        this.mainBox.add_child(this.todayTasksBox);
        
        this.todayInput = new St.Entry({
            hint_text: 'Add task for today...',
            style_class: 'task-input',
            can_focus: true,
            x_expand: true
        });
        this.todayInput.clutter_text.connect('activate', () => this._addTask(this.todayInput, 'today'));
        this.mainBox.add_child(this.todayInput);

        // --- TOMORROW SECTION ---
        this.mainBox.add_child(new St.Label({ text: 'TOMORROW', style_class: 'task-section-header' }));
        
        this.tomorrowTasksBox = new St.BoxLayout({ vertical: true, x_expand: true });
        this.mainBox.add_child(this.tomorrowTasksBox);
        
        this.tomorrowInput = new St.Entry({
            hint_text: 'Add task for tomorrow...',
            style_class: 'task-input',
            can_focus: true,
            x_expand: true
        });
        this.tomorrowInput.clutter_text.connect('activate', () => this._addTask(this.tomorrowInput, 'tomorrow'));
        this.mainBox.add_child(this.tomorrowInput);

        // Add to menu
        let scrollMenuItem = new PopupMenu.PopupBaseMenuItem({ reactive: false });
        scrollMenuItem.add_child(this.scrollView);
        this.menu.addMenuItem(scrollMenuItem);
    }

    _createTaskWidget(task, listType, index) {
        let box = new St.BoxLayout({ style_class: 'task-item', reactive: true, x_expand: true });
        
        // Checkbox
        let checkbox = new St.Button({
            child: new St.Icon({ icon_name: task.done ? 'object-select-symbolic' : 'radio-symbolic' }),
            style_class: 'task-checkbox'
        });
        checkbox.connect('clicked', () => {
            task.done = !task.done;
            this.storage.save();
            this._populateTasks(); // Refresh to trigger strike-through and reordering
        });

        // Label
        let label = new St.Label({
            text: task.text,
            style_class: task.done ? 'task-label task-label-completed' : 'task-label',
            y_align: Clutter.ActorAlign.CENTER,
            x_expand: true
        });

        // Delete Button
        let deleteBtn = new St.Button({
            child: new St.Icon({ icon_name: 'user-trash-symbolic' }),
            style_class: 'task-delete-btn'
        });
        deleteBtn.connect('clicked', () => {
            this.storage.getData()[listType].splice(index, 1);
            this.storage.save();
            this._populateTasks();
        });

        box.add_child(checkbox);
        box.add_child(label);
        box.add_child(deleteBtn);

        return box;
    }

    _populateTasks() {
        // Clear old tasks before re-rendering
        this.todayTasksBox.destroy_all_children();
        this.tomorrowTasksBox.destroy_all_children();
        
        const data = this.storage.getData();

        // Sort: pending first, completed at the bottom
        const sortTasks = (a, b) => a.done === b.done ? 0 : a.done ? 1 : -1;
        data.today.sort(sortTasks);
        data.tomorrow.sort(sortTasks);

        // Populate Today
        data.today.forEach((task, index) => {
            this.todayTasksBox.add_child(this._createTaskWidget(task, 'today', index));
        });

        // Populate Tomorrow
        data.tomorrow.forEach((task, index) => {
            this.tomorrowTasksBox.add_child(this._createTaskWidget(task, 'tomorrow', index));
        });
    }

    _addTask(inputField, listType) {
        const text = inputField.get_text().trim();
        if (!text) return;

        const newTask = { text: text, done: false, id: GLib.uuid_string_random() };
        this.storage.getData()[listType].push(newTask);

        inputField.set_text('');
        this.storage.save();
        this._populateTasks();
    }

    destroy() {
        this.storage.destroy();
        super.destroy();
    }
});

export default class TodayTomorrowExtension extends Extension {
    enable() {
        this._indicator = new TodoIndicator(this);
        Main.panel.addToStatusArea(this.uuid, this._indicator, 0, 'right');
    }

    disable() {
        if (this._indicator) {
            this._indicator.destroy();
            this._indicator = null;
        }
    }
}