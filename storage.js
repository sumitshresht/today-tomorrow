import GLib from 'gi://GLib';
import Gio from 'gi://Gio';

export class StorageManager {
    constructor(extensionPath) {
        this._file = Gio.File.new_for_path(extensionPath + '/data.json');
        this._data = { today: [], tomorrow: [], lastDate: this._getTodayString() };
        this._saveTimeoutId = null;
        this.load();
    }

    _getTodayString() {
        const now = GLib.DateTime.new_now_local();
        return `${now.get_year()}-${now.get_month()}-${now.get_day_of_month()}`;
    }

    load() {
        try {
            if (this._file.query_exists(null)) {
                const [, contents] = this._file.load_contents(null);
                const text = new TextDecoder('utf-8').decode(contents);
                const parsedData = JSON.parse(text);
                
                // Merge loaded data with defaults in case 'lastDate' is missing from old saves
                this._data = { ...this._data, ...parsedData };
            }
        } catch (e) {
            console.error('Failed to load tasks:', e);
        }
    }

    save() {
        if (this._saveTimeoutId) {
            GLib.source_remove(this._saveTimeoutId);
        }
        this._saveTimeoutId = GLib.timeout_add_seconds(GLib.PRIORITY_DEFAULT, 2, () => {
            try {
                const text = JSON.stringify(this._data);
                const contents = new GLib.Bytes(new TextEncoder().encode(text));
                this._file.replace_contents_bytes_async(
                    contents, null, false, Gio.FileCreateFlags.REPLACE_DESTINATION, null, null
                );
            } catch (e) {
                console.error('Failed to save tasks:', e);
            }
            this._saveTimeoutId = null;
            return GLib.SOURCE_REMOVE;
        });
    }

    _checkMissedRollover() {
        const todayStr = this._getTodayString();
        // If the saved date is older than today, trigger rollover immediately
        if (this._data.lastDate !== todayStr) {
            this.rollover();
        }
    }

    getData() { 
        this._checkMissedRollover(); // Bulletproof check every time tasks are read
        return this._data; 
    }

    rollover() {
        // Move tomorrow's tasks to today, keep unfinished today tasks
        const unfinishedToday = this._data.today.filter(t => !t.done);
        this._data.today = [...unfinishedToday, ...this._data.tomorrow];
        this._data.tomorrow = [];
        
        // Update the date stamp
        this._data.lastDate = this._getTodayString();
        
        this.save();
    }

    scheduleRollover(onRolloverCallback) {
        const now = GLib.DateTime.new_now_local();
        
        const tomorrow = GLib.DateTime.new_local(
            now.get_year(), 
            now.get_month(), 
            now.get_day_of_month(), 
            0, 0, 0
        ).add_days(1);
        
        const secondsUntilMidnight = tomorrow.difference(now) / 1000000;

        this._rolloverTimeoutId = GLib.timeout_add_seconds(GLib.PRIORITY_DEFAULT, secondsUntilMidnight, () => {
            this.rollover();
            if (onRolloverCallback) onRolloverCallback();
            this.scheduleRollover(onRolloverCallback); // Reschedule for next day
            return GLib.SOURCE_REMOVE;
        });
    }

    destroy() {
        if (this._saveTimeoutId) {
            GLib.source_remove(this._saveTimeoutId);
            this.save(); 
        }
        if (this._rolloverTimeoutId) {
            GLib.source_remove(this._rolloverTimeoutId);
        }
    }
}