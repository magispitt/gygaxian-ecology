import fs from "node:fs";
const read=p=>JSON.parse(fs.readFileSync(new URL("../"+p,import.meta.url),"utf8"));
function reconstruct(m,read){const obj={};for(const c of m.components){const part=read(c.path);for(const [k,v] of Object.entries(part)){if(k in obj){if(!Array.isArray(obj[k])||!Array.isArray(v))throw Error("duplicate scalar "+k);obj[k].push(...v)}else obj[k]=v}}return Object.fromEntries(m.key_order.map(k=>[k,obj[k]]))}
const m=read("research/reconciliation/v97_component_manifest.json");if(JSON.stringify(reconstruct(m,read))!==JSON.stringify(read(m.combined_path)))throw Error("V97 component mismatch");console.log("V97 components match combined register");
