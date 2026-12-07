class Pila {
    constructor() { this.datos = []; }
    push(x) { this.datos.push(x); return this; }
    pop() { return this.datos.pop(); }
    peek() { return this.datos[this.datos.length - 1]; }
    get size() { return this.datos.length; }
    toArray() { return this.datos.slice().reverse(); }
    static desde(items) { const p = new Pila(); items.forEach(i => p.push(i)); return p; }
}
class Cola {
    constructor() { this.datos = []; }
    enqueue(x) { this.datos.push(x); return this; }
    dequeue() { return this.datos.shift(); }
    peek() { return this.datos[0]; }
    get size() { return this.datos.length; }
    toArray() { return this.datos.slice(); }
    static desde(items) { const c = new Cola(); items.forEach(i => c.enqueue(i)); return c; }
}
export { Pila, Cola };
