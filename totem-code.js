// 图腾序号编码和解码工具

/**
 * 将图腾pattern编码为四位数字
 * 编码规则：
 * - 单格（1个格子）：最上(0-0)=0, 第二(1-1)=1, 第三(2-2)=2, 最下(3-3)=3
 * - 双格连续（2个格子）：最上(0-1)=4, 居中(1-2)=5, 最下(2-3)=6
 * - 三格连续（3个格子）：上(0-2)=7, 下(1-3)=8
 * - 四格全满(0-3)：9
 */
function encodePatternToCode(pattern) {
    if (!pattern || pattern.length !== 4) return '0000';
    
    const code = [];
    for (let col = 0; col < 4; col++) {
        let { darkStart, darkEnd } = pattern[col];
        
        // 处理无效或全白情况，默认为最上单格(0)
        if (darkStart === -1 || darkEnd === -1 || darkStart > darkEnd) {
            code.push('0');
            continue;
        }
        
        const count = darkEnd - darkStart + 1;
        
        if (count === 1) {
            // 单格：0-3
            if (darkStart >= 0 && darkStart <= 3) {
                code.push(darkStart.toString());
            } else {
                code.push('0');
            }
        } else if (count === 2) {
            // 双格：4-6
            if (darkStart === 0) code.push('4');      // 最上 (0-1)
            else if (darkStart === 1) code.push('5'); // 居中 (1-2)
            else if (darkStart === 2) code.push('6'); // 最下 (2-3)
            else code.push('0'); // 默认
        } else if (count === 3) {
            // 三格：7-8
            if (darkStart === 0) code.push('7');      // 上 (0-2)
            else if (darkStart === 1) code.push('8'); // 下 (1-3)
            else code.push('0'); // 默认
        } else if (count === 4) {
            // 四格全满：9
            code.push('9');
        } else {
            code.push('0'); // 默认
        }
    }
    
    return code.join('');
}

/**
 * 将四位数字解码为图腾pattern
 */
function decodeCodeToPattern(code) {
    if (!code || code.length !== 4) return null;
    
    const pattern = [];
    for (let i = 0; i < 4; i++) {
        const digit = parseInt(code[i]);
        if (isNaN(digit) || digit < 0 || digit > 9) {
            return null; // 无效输入
        }
        
        let darkStart, darkEnd;
        
        switch(digit) {
            case 0: darkStart = 0; darkEnd = 0; break; // 最上单格
            case 1: darkStart = 1; darkEnd = 1; break; // 第二单格
            case 2: darkStart = 2; darkEnd = 2; break; // 第三单格
            case 3: darkStart = 3; darkEnd = 3; break; // 最下单格
            case 4: darkStart = 0; darkEnd = 1; break; // 最上双格
            case 5: darkStart = 1; darkEnd = 2; break; // 居中双格
            case 6: darkStart = 2; darkEnd = 3; break; // 最下双格
            case 7: darkStart = 0; darkEnd = 2; break; // 上三格
            case 8: darkStart = 1; darkEnd = 3; break; // 下三格
            case 9: darkStart = 0; darkEnd = 3; break; // 四格全满
            default: darkStart = 0; darkEnd = 0;
        }
        
        pattern.push({ darkStart, darkEnd });
    }
    
    return pattern;
}

// 等待DOM加载完成
document.addEventListener('DOMContentLoaded', function() {
    const codeInput = document.getElementById('totemCodeInput');
    const applyBtn = document.getElementById('applyTotemCodeBtn');
    const refreshBtn = document.getElementById('totemRefreshBtn');
    
    if (!codeInput || !applyBtn) {
        console.warn('图腾序号输入元素未找到');
        return;
    }
    
    // 限制只能输入数字
    codeInput.addEventListener('input', function(e) {
        this.value = this.value.replace(/[^0-9]/g, '').slice(0, 4);
    });
    
    // 应用序号生成图腾
    function applyTotemCode() {
        const code = codeInput.value.padEnd(4, '0').slice(0, 4);
        const pattern = decodeCodeToPattern(code);
        
        if (pattern && typeof window.gridArt !== 'undefined') {
            window.gridArt.setPattern(pattern);
            codeInput.value = code;
            console.log('应用图腾序号:', code);
            
            // 同步更新信息看板
            const artworkCodeEl = document.getElementById('artworkTotemCode');
            if (artworkCodeEl) {
                artworkCodeEl.textContent = code;
            }
        } else {
            console.error('无法应用图腾序号');
        }
    }
    
    // 随机生成新图腾
    function generateRandomTotem() {
        const randomCode = Math.floor(Math.random() * 10000).toString().padStart(4, '0');
        const pattern = decodeCodeToPattern(randomCode);
        
        if (pattern && typeof window.gridArt !== 'undefined') {
            window.gridArt.setPattern(pattern);
            codeInput.value = randomCode;
            console.log('随机生成图腾序号:', randomCode);
            
            // 同步更新信息看板
            const artworkCodeEl = document.getElementById('artworkTotemCode');
            if (artworkCodeEl) {
                artworkCodeEl.textContent = randomCode;
            }
        }
    }
    
    // 点击应用按钮
    applyBtn.addEventListener('click', applyTotemCode);
    
    // 点击刷新按钮
    if (refreshBtn) {
        refreshBtn.addEventListener('click', generateRandomTotem);
    }
    
    // 按下回车键应用
    codeInput.addEventListener('keypress', function(e) {
        if (e.key === 'Enter') {
            applyTotemCode();
        }
    });
    
    // 初始化显示当前图腾序号
    function initializeCurrentCode() {
        if (typeof window.gridArt !== 'undefined') {
            try {
                const currentPattern = window.gridArt.getPattern();
                const currentCode = encodePatternToCode(currentPattern);
                codeInput.value = currentCode;
                lastCode = currentCode;
                
                // 同步更新信息看板
                const artworkCodeEl = document.getElementById('artworkTotemCode');
                if (artworkCodeEl) {
                    artworkCodeEl.textContent = currentCode;
                }
            } catch(e) {
                // 忽略错误，等待加载
            }
        }
    }
    
    // 延迟初始化，确保gridArt已加载
    setTimeout(initializeCurrentCode, 500);
    
    // 监听图腾变化，自动更新显示的序号
    let lastCode = '';
    
    setInterval(function() {
        if (typeof window.gridArt !== 'undefined') {
            try {
                const currentPattern = window.gridArt.getPattern();
                const currentCode = encodePatternToCode(currentPattern);
                
                // 只有当图腾真正改变时才更新
                if (currentCode !== lastCode) {
                    lastCode = currentCode;
                    
                    // 更新输入框（仅当未聚焦时）
                    if (document.activeElement !== codeInput) {
                        codeInput.value = currentCode;
                    }
                    
                    // 同步更新信息看板中的序号
                    const artworkCodeEl = document.getElementById('artworkTotemCode');
                    if (artworkCodeEl) {
                        artworkCodeEl.textContent = currentCode;
                    }
                }
            } catch(e) {
                // 忽略错误
            }
        }
    }, 500); // 每500ms检查一次
    
    console.log('图腾序号功能已加载');
});

// 导出函数供外部使用
window.totemCodeUtils = {
    encode: encodePatternToCode,
    decode: decodeCodeToPattern
};
