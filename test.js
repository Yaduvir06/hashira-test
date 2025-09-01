const fs = require('fs');
const path = require('path');

/**
 * Convert a number from any base to decimal
 * @param {string} value - The value in the given base
 * @param {string} base - The base of the number system
 * @returns {number} - The decimal equivalent
 */
function convertToDecimal(value, base) {
    const baseNum = parseInt(base, 10);
    if (baseNum < 2 || baseNum > 36) {
        throw new Error(`Invalid base: ${base}. Base must be between 2 and 36.`);
    }
    
    const digits = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ';
    let result = 0;
    let power = 0;
    
    // Process from right to left
    for (let i = value.length - 1; i >= 0; i--) {
        const digit = value[i].toUpperCase();
        const digitValue = digits.indexOf(digit);
        
        if (digitValue === -1 || digitValue >= baseNum) {
            throw new Error(`Invalid digit '${digit}' for base ${base}`);
        }
        
        result += digitValue * Math.pow(baseNum, power);
        power++;
    }
    
    return result;
}

/**
 * Parse JSON data to extract (x, y) coordinate pairs
 * @param {Object} data - The JSON data object
 * @returns {Array} - Array of [x, y] coordinate pairs
 */
function parseCoordinates(data) {
    const coordinates = [];
    const keys = data.keys;
    
    if (!keys || !keys.n || !keys.k) {
        throw new Error('Invalid JSON format: missing keys.n or keys.k');
    }
    
    console.log(`Processing ${keys.n} roots, minimum ${keys.k} required for degree ${keys.k - 1} polynomial`);
    
    // Extract coordinate pairs from numbered entries
    for (const key in data) {
        if (key !== 'keys' && !isNaN(parseInt(key))) {
            const x = parseInt(key);
            const entry = data[key];
            
            if (!entry.base || !entry.value) {
                throw new Error(`Invalid entry for key ${key}: missing base or value`);
            }
            
            try {
                const y = convertToDecimal(entry.value, entry.base);
                coordinates.push([x, y]);
                console.log(`Point: (${x}, ${y}) [base ${entry.base}: ${entry.value}]`);
            } catch (error) {
                throw new Error(`Error converting value for key ${key}: ${error.message}`);
            }
        }
    }
    
    if (coordinates.length < keys.k) {
        throw new Error(`Insufficient data points: need at least ${keys.k}, got ${coordinates.length}`);
    }
    
    return coordinates.slice(0, keys.k); // Use only the required number of points
}

/**
 * Implement Lagrange interpolation to find polynomial coefficients
 * @param {Array} points - Array of [x, y] coordinate pairs
 * @returns {Array} - Array of polynomial coefficients [a0, a1, a2, ...] for f(x) = a0 + a1*x + a2*x^2 + ...
 */
function lagrangeInterpolation(points) {
    const n = points.length;
    const coefficients = new Array(n).fill(0);
    
    console.log('\nPerforming Lagrange interpolation...');
    
    // For each point, calculate its Lagrange basis polynomial
    for (let i = 0; i < n; i++) {
        const [xi, yi] = points[i];
        
        // Calculate the Lagrange basis polynomial Li(x) for point i
        // Li(x) = yi * ∏(x - xj)/(xi - xj) for j ≠ i
        
        // Start with the coefficient array for this basis polynomial
        let basisCoeffs = [1]; // Start with polynomial "1"
        
        for (let j = 0; j < n; j++) {
            if (i !== j) {
                const [xj] = points[j];
                const denominator = xi - xj;
                
                if (denominator === 0) {
                    throw new Error(`Duplicate x-coordinates found: ${xi}`);
                }
                
                // Multiply current polynomial by (x - xj)/(xi - xj)
                const newCoeffs = new Array(basisCoeffs.length + 1).fill(0);
                
                // Multiply by (x - xj)
                for (let k = 0; k < basisCoeffs.length; k++) {
                    newCoeffs[k + 1] += basisCoeffs[k]; // x term
                    newCoeffs[k] += basisCoeffs[k] * (-xj); // constant term
                }
                
                // Divide by (xi - xj)
                for (let k = 0; k < newCoeffs.length; k++) {
                    newCoeffs[k] /= denominator;
                }
                
                basisCoeffs = newCoeffs;
            }
        }
        
        // Multiply by yi and add to final coefficients
        for (let k = 0; k < basisCoeffs.length; k++) {
            if (k >= coefficients.length) {
                coefficients.push(0);
            }
            coefficients[k] += yi * basisCoeffs[k];
        }
    }
    
    return coefficients;
}

/**
 * Display polynomial in readable format
 * @param {Array} coefficients - Array of polynomial coefficients
 */
function displayPolynomial(coefficients) {
    console.log('\nPolynomial coefficients:');
    
    let polynomial = 'f(x) = ';
    const terms = [];
    
    for (let i = 0; i < coefficients.length; i++) {
        const coeff = coefficients[i];
        
        if (Math.abs(coeff) < 1e-10) continue; // Skip near-zero coefficients
        
        let term = '';
        if (i === 0) {
            term = coeff.toString();
        } else if (i === 1) {
            term = coeff === 1 ? 'x' : coeff === -1 ? '-x' : `${coeff}x`;
        } else {
            term = coeff === 1 ? `x^${i}` : coeff === -1 ? `-x^${i}` : `${coeff}x^${i}`;
        }
        
        terms.push(term);
        
        console.log(`  Coefficient of x^${i}: ${coeff}`);
    }
    
    if (terms.length === 0) {
        polynomial += '0';
    } else {
        polynomial += terms.join(' + ').replace(/\+ -/g, '- ');
    }
    
    console.log(`\n${polynomial}`);
    
    // Specifically highlight the constant term
    if (coefficients.length > 0) {
        console.log(`\nConstant term 'c': ${coefficients[0]}`);
    }
}

/**
 * Verify the polynomial by substituting original points
 * @param {Array} coefficients - Polynomial coefficients
 * @param {Array} points - Original data points
 */
function verifyPolynomial(coefficients, points) {
    console.log('\nVerification:');
    let allCorrect = true;
    
    for (const [x, expectedY] of points) {
        let calculatedY = 0;
        
        // Calculate f(x) using the polynomial
        for (let i = 0; i < coefficients.length; i++) {
            calculatedY += coefficients[i] * Math.pow(x, i);
        }
        
        const error = Math.abs(calculatedY - expectedY);
        const isCorrect = error < 1e-10;
        
        console.log(`  f(${x}) = ${calculatedY.toFixed(6)}, expected: ${expectedY}, error: ${error.toExponential(2)} ${isCorrect ? '✓' : '✗'}`);
        
        if (!isCorrect) {
            allCorrect = false;
        }
    }
    
    console.log(`\nVerification ${allCorrect ? 'PASSED' : 'FAILED'}`);
}

/**
 * Main function to process the JSON file and solve the polynomial
 * @param {string} filePath - Path to the JSON file
 */
function solveLagrangePolynomial(filePath) {
    try {
        console.log(`Reading JSON file: ${filePath}`);
        
        // Read and parse JSON file
        const jsonData = fs.readFileSync(filePath, 'utf8');
        const data = JSON.parse(jsonData);
        
        console.log('JSON data loaded successfully');
        
        // Parse coordinates from JSON
        const coordinates = parseCoordinates(data);
        
        // Perform Lagrange interpolation
        const coefficients = lagrangeInterpolation(coordinates);
        
        // Display results
        displayPolynomial(coefficients);
        
        // Verify the solution
        verifyPolynomial(coefficients, coordinates);
        
        return coefficients;
        
    } catch (error) {
        console.error('Error:', error.message);
        process.exit(1);
    }
}

// Main execution
function main() {
    const args = process.argv.slice(2);
    
    if (args.length === 0) {
        console.log('Usage: node lagrange-solver.js <json-file-path>');
        console.log('Example: node lagrange-solver.js test-case.json');
        process.exit(1);
    }
    
    const filePath = args[0];
    
    if (!fs.existsSync(filePath)) {
        console.error(`File not found: ${filePath}`);
        process.exit(1);
    }
    
    console.log('='.repeat(60));
    console.log('LAGRANGE INTERPOLATION POLYNOMIAL SOLVER');
    console.log('='.repeat(60));
    
    solveLagrangePolynomial(filePath);
}

// Run the script if called directly
if (require.main === module) {
    main();
}

module.exports = {
    convertToDecimal,
    parseCoordinates,
    lagrangeInterpolation,
    solveLagrangePolynomial
};
