// conta os triangulos de cada modelo feito no codigo
const R = new URL('../../src/cidade/render/', import.meta.url).href;
const tri = (g: any) => Math.round((g.index ? g.index.count : g.getAttribute('position').count) / 3);
const out: Record<string, number | string> = {};
const tryIt = async (name: string, f: () => Promise<any> | any) => { try { out[name] = tri(await f()); } catch (e) { out[name] = 'ERRO ' + String(e).slice(0, 80); } };
const car = await import(R + 'car.ts').catch(e => ({ err: e }));
const veh = await import(R + 'vehicles.ts').catch(e => ({ err: e }));
const ppl = await import(R + 'people.ts').catch(e => ({ err: e }));
const trees = await import(R + 'trees.ts').catch(e => ({ err: e }));
const props = await import(R + 'props.ts').catch(e => ({ err: e }));
const det = await import(R + 'details.ts').catch(e => ({ err: e }));
const mon = await import(R + 'monuments.ts').catch(e => ({ err: e }));
for (const [n, m] of Object.entries({ car, veh, ppl, trees, props, det, mon })) if ((m as any).err) console.log('falhou', n, String((m as any).err).slice(0, 200));
await tryIt('carro (carrocaria)', () => car.carBodyGeometry());
await tryIt('carro (roda)', () => car.carWheelGeometry());
await tryIt('carro inteiro (transito)', () => car.carWholeGeometry());
await tryIt('onibus', () => veh.busGeometry());
await tryIt('metro (ponta)', () => veh.metroModule(true));
await tryIt('metro (meio)', () => veh.metroModule(false));
await tryIt('eletrico', () => veh.tramGeometry());
await tryIt('trem (cabine)', () => veh.trainCar(true));
await tryIt('trem (meio)', () => veh.trainCar(false));
await tryIt('pedestre', () => ppl.personGeometry());
for (const d of ['near', 'far']) { await tryIt(`arvore folhosa (${d})`, () => trees.planeTree(d)); await tryIt(`pinheiro (${d})`, () => trees.stonePine(d)); await tryIt(`palmeira (${d})`, () => trees.palmTree(d)); }
for (const k of ['streetLamp', 'wallLantern', 'bollard', 'litterBin', 'bench', 'trafficLight', 'busShelter']) await tryIt(k, () => props[k]());
for (const k of ['balcony', 'chimney', 'aircon', 'antenna', 'tank', 'dormer', 'awning', 'signBoard', 'billboard', 'mupi']) await tryIt(k, () => det[k]());
await tryIt('Cristo', () => mon.cristoGeometry()); await tryIt('MAC', () => mon.macGeometry());
console.log(JSON.stringify(out, null, 0));
