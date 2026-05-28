import Adw from 'gi://Adw';
import Gtk from 'gi://Gtk';
import { ExtensionPreferences } from 'resource:///org/gnome/Shell/Extensions/js/extensions/prefs.js';

export default class TodayTomorrowPreferences extends ExtensionPreferences {
    fillPreferencesWindow(window) {
        window.set_default_size(600, 400);

        const page = new Adw.PreferencesPage();
        const group = new Adw.PreferencesGroup({
            title: 'Behavior Settings',
            description: 'Configure how Today and Tomorrow acts.'
        });

        // Future setting: Auto-delete completed tasks on rollover
        const autoDeleteRow = new Adw.ActionRow({
            title: 'Auto-delete completed tasks',
            subtitle: 'Removes finished tasks at midnight instead of keeping them.'
        });
        
        const autoDeleteSwitch = new Gtk.Switch({
            valign: Gtk.Align.CENTER,
            active: false 
        });
        
        autoDeleteRow.add_suffix(autoDeleteSwitch);
        group.add(autoDeleteRow);

        page.add(group);
        window.add(page);
    }
}