// ============================================================================
// --- frontend/js/core/parser.js ---
//
// ROLE: Unity .meta YAML Serialization Engine
//
// DESCRIPTION:
// Parses Unity YAML metadata to extract individual sprite slice rectangles, 
// pivots, borders, IDs, and alignments. Re-serializes modified state back 
// into compliant Unity YAML with preserved formatting and nameFileIdTables.
//
// FUNCTIONS & EXPORTS:
// 1. uuidv4()
//    Generates randomized GUIDs for newly created sprite slices.
//
// 2. parseSpriteSheet(text)
//    Extracts sprite slices from raw Unity YAML metadata text.
//
// 3. generateMetaYaml(originalMeta, slices)
//    Injects updated slice definitions and file ID tables into original YAML.
// ============================================================================

function uuidv4() {
    return 'xxxxxxxxxxxx4xxxyxxxxxxxxxxxxxxx'.replace(/[xy]/g, function(c) {
        var r = Math.random() * 16 | 0, v = c == 'x' ? r : (r & 0x3 | 0x8);
        return v.toString(16);
    });
}

export function parseSpriteSheet(text) {
    const parsed = [];
    if (!text) return parsed;

    const blocks = text.split(/-\s*serializedVersion:\s*2/);
    
    for (let i = 1; i < blocks.length; i++) {
        const block = blocks[i];
        
        const nameMatch = block.match(/name:\s*([^\r\n]+)/);
        const rectMatch = block.match(/rect:[\s\S]*?x:\s*([\d.-]+)[\s\S]*?y:\s*([\d.-]+)[\s\S]*?width:\s*([\d.-]+)[\s\S]*?height:\s*([\d.-]+)/);
        
        if (nameMatch && rectMatch) {
            const borderMatch = block.match(/border:\s*\{x:\s*([\d.-]+),\s*y:\s*([\d.-]+),\s*z:\s*([\d.-]+),\s*w:\s*([\d.-]+)\}/);
            const pivotMatch = block.match(/pivot:\s*\{x:\s*([\d.-]+),\s*y:\s*([\d.-]+)\}/);
            const alignMatch = block.match(/alignment:\s*(\d+)/);
            const spriteIDMatch = block.match(/spriteID:\s*([a-fA-F0-9]+)/);
            const internalIDMatch = block.match(/internalID:\s*(-?\d+)/);

            let alignment = alignMatch ? parseInt(alignMatch[1]) : 0;
            let pX = pivotMatch ? parseFloat(pivotMatch[1]) : 0.5;
            let pY = pivotMatch ? parseFloat(pivotMatch[2]) : 0.5;

            parsed.push({
                name: nameMatch[1].trim().replace(/^["']|["']$/g, ''),
                x: parseFloat(rectMatch[1]),
                y: parseFloat(rectMatch[2]),
                w: parseFloat(rectMatch[3]),
                h: parseFloat(rectMatch[4]),
                border: borderMatch ? {
                    l: parseFloat(borderMatch[1]), b: parseFloat(borderMatch[2]),
                    r: parseFloat(borderMatch[3]), t: parseFloat(borderMatch[4])
                } : { l: 0, b: 0, r: 0, t: 0 },
                pivot: { x: pX, y: pY },
                spriteID: spriteIDMatch ? spriteIDMatch[1] : (Math.random().toString(16).slice(2)),
                internalID: internalIDMatch ? parseInt(internalIDMatch[1]) : undefined 
            });
        }
    }
    return parsed;
}

export function generateMetaYaml(originalMeta, slices) {
    const spritesMatch = originalMeta.match(/^(\s*)sprites:.*$/m);
    if (!spritesMatch) return originalMeta; 

    const indent = spritesMatch[1]; 
    const startIndex = spritesMatch.index + spritesMatch[0].length + 1; 

    const endRegex = new RegExp(`^${indent}[a-zA-Z]`, 'm');
    const afterSprites = originalMeta.substring(startIndex);
    const endMatch = afterSprites.match(endRegex);

    let endIndex = originalMeta.length;
    if (endMatch) {
        endIndex = startIndex + endMatch.index;
    }

    let newSpritesYAML = '';
    let tableYAML = `${indent}nameFileIdTable:\n`;

    if (slices.length === 0) {
        newSpritesYAML = `${indent}sprites: []\n`;
        tableYAML = `${indent}nameFileIdTable: {}\n`;
    } else {
        newSpritesYAML = `${indent}sprites:\n`;
        slices.forEach(s => {
            const sID = s.spriteID || uuidv4();
            const internalID = s.internalID || Math.floor(Math.random() * Number.MAX_SAFE_INTEGER) * (Math.random() < 0.5 ? -1 : 1);

            newSpritesYAML += `${indent}- serializedVersion: 2\n`;
            newSpritesYAML += `${indent}  name: ${s.name}\n`;
            newSpritesYAML += `${indent}  rect:\n`;
            newSpritesYAML += `${indent}    serializedVersion: 2\n`;
            newSpritesYAML += `${indent}    x: ${Math.round(s.x)}\n`;
            newSpritesYAML += `${indent}    y: ${Math.round(s.y)}\n`;
            newSpritesYAML += `${indent}    width: ${Math.round(s.w)}\n`;
            newSpritesYAML += `${indent}    height: ${Math.round(s.h)}\n`;
            
            let align = 9;
            const alignMap = {
                0: {x: 0.5, y: 0.5}, 1: {x: 0.0, y: 1.0}, 2: {x: 0.5, y: 1.0},
                3: {x: 1.0, y: 1.0}, 4: {x: 0.0, y: 0.5}, 5: {x: 1.0, y: 0.5},
                6: {x: 0.0, y: 0.0}, 7: {x: 0.5, y: 0.0}, 8: {x: 1.0, y: 0.0}
            };
            for (const [k, v] of Object.entries(alignMap)) {
                if (Math.abs(s.pivot.x - v.x) < 0.0001 && Math.abs(s.pivot.y - v.y) < 0.0001) {
                    align = parseInt(k);
                    break;
                }
            }

            newSpritesYAML += `${indent}  alignment: ${align}\n`;
            newSpritesYAML += `${indent}  pivot: {x: ${s.pivot.x}, y: ${s.pivot.y}}\n`;
            newSpritesYAML += `${indent}  border: {x: ${Math.round(s.border.l)}, y: ${Math.round(s.border.b)}, z: ${Math.round(s.border.r)}, w: ${Math.round(s.border.t)}}\n`;
            newSpritesYAML += `${indent}  customData: \n`;
            newSpritesYAML += `${indent}  outline: []\n`;
            newSpritesYAML += `${indent}  physicsShape: []\n`;
            newSpritesYAML += `${indent}  tessellationDetail: 0\n`;
            newSpritesYAML += `${indent}  bones: []\n`;
            newSpritesYAML += `${indent}  spriteID: ${sID}\n`;
            newSpritesYAML += `${indent}  internalID: ${internalID}\n`;
            newSpritesYAML += `${indent}  vertices: []\n`;
            newSpritesYAML += `${indent}  indices: \n`;
            newSpritesYAML += `${indent}  edges: []\n`;
            newSpritesYAML += `${indent}  weights: []\n`;
            
            tableYAML += `${indent}  ${s.name}: ${internalID}\n`;
        });
    }
    
    let result = originalMeta.substring(0, spritesMatch.index) + newSpritesYAML + originalMeta.substring(endIndex);
    const tableRegex = new RegExp(`^${indent}nameFileIdTable:[\\s\\S]*?(?=^${indent}[a-zA-Z]|$)`, 'm');
    
    if (tableRegex.test(result)) {
        result = result.replace(tableRegex, tableYAML);
    } else {
        result = result.replace(/(\n\s*spritePackingTag:)/, `\n${tableYAML.trimEnd()}$1`);
    }
    
    return result;
}