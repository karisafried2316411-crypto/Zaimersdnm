
// Helper to generate IDs
const generateId = () => {
    return Date.now().toString(36) + Math.random().toString(36).substr(2);
};

class LocalDatabase {
    private getKey(collection: string) {
        return `mfo_local_db_${collection}`;
    }

    private getCollection<T>(collection: string): T[] {
        const data = localStorage.getItem(this.getKey(collection));
        return data ? JSON.parse(data) : [];
    }

    private saveCollection<T>(collection: string, data: T[]) {
        localStorage.setItem(this.getKey(collection), JSON.stringify(data));
    }

    async findOne<T>(collection: string, predicate: (item: T) => boolean): Promise<T | null> {
        const items = this.getCollection<T>(collection);
        return items.find(predicate) || null;
    }

    async find<T>(collection: string, predicate: (item: T) => boolean = () => true): Promise<T[]> {
        const items = this.getCollection<T>(collection);
        return items.filter(predicate);
    }

    async insert<T>(collection: string, item: any): Promise<T> {
        const items = this.getCollection<T>(collection);
        const newItem = {
            id: generateId(),
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
            ...item
        };
        items.push(newItem);
        this.saveCollection(collection, items);
        return newItem as T;
    }

    async update<T extends { id: string }>(collection: string, id: string, updates: Partial<T>): Promise<T> {
        const items = this.getCollection<T>(collection);
        const index = items.findIndex(i => i.id === id);
        
        if (index === -1) throw new Error(`Record with ID ${id} not found in ${collection}`);
        
        const existing = items[index];
        const updated = {
            ...existing,
            ...updates,
            updated_at: new Date().toISOString()
        };
        
        items[index] = updated;
        this.saveCollection(collection, items);
        return updated;
    }
}

export const db = new LocalDatabase();
