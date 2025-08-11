// Weather Chart JS

document.addEventListener('DOMContentLoaded', function() {
    // References to DOM elements
    const yearSelect = document.getElementById('yearSelect');
    const dataTypeSelect = document.getElementById('dataType');
    const updateChartBtn = document.getElementById('updateChart');
    const ctx = document.getElementById('weatherChart').getContext('2d');
    
    // Chart instance
    let weatherChart = null;
    
    // Data storage
    let weatherData = [];
    let years = new Set();
    
    // Parse CSV data
    Papa.parse('Temperate and rainfall.csv', {
        download: true,
        header: true,
        skipEmptyLines: true,
        dynamicTyping: true,
        complete: function(results) {
            // Process the data
            weatherData = results.data;
            
            // Extract available years for the dropdown
            weatherData.forEach(row => {
                if (row.Year) {
                    years.add(row.Year);
                }
            });
            
            // Populate year dropdown
            populateYearDropdown();
            
            // Initial chart
            createChart();
            
            // Add event listener for the update button
            updateChartBtn.addEventListener('click', createChart);
        },
        error: function(error) {
            console.error('Error parsing CSV:', error);
        }
    });
    
    function populateYearDropdown() {
        // Sort years numerically
        const sortedYears = Array.from(years).sort((a, b) => a - b);
        
        // Add options to the dropdown
        sortedYears.forEach(year => {
            const option = document.createElement('option');
            option.value = year;
            option.textContent = year;
            yearSelect.appendChild(option);
        });
    }
    
    // Calculate exponential moving average for an array
    function calculateEMA(data, period) {
        const result = [];
        const alpha = 2 / (period + 1); // Smoothing factor
        
        // Add null values for the first (period-1) points
        for (let i = 0; i < period - 1; i++) {
            result.push(null);
        }
        
        // Use SMA as the first EMA value
        let firstValue = 0;
        for (let i = 0; i < period; i++) {
            firstValue += data[i];
        }
        firstValue = firstValue / period;
        result.push(firstValue);
        
        // Calculate EMA for the rest of the points
        // EMA = Price(t) * alpha + EMA(y) * (1 - alpha)
        for (let i = period; i < data.length; i++) {
            const ema = data[i] * alpha + result[result.length - 1] * (1 - alpha);
            result.push(ema);
        }
        
        return result;
    }
    
    // Function to project moving average into the future
    function projectMovingAverage(data, days) {
        if (data.length < 5) return [];
        
        const projectedData = [...data];
        // Use the last 5 points for the initial projection
        const lastFiveAvg = data.slice(-5).reduce((sum, val) => sum + val, 0) / 5;
        
        for (let i = 0; i < days; i++) {
            projectedData.push(lastFiveAvg);
        }
        
        return projectedData;
    }
    
    // Generate future dates
    function generateFutureDates(lastDate, count) {
        const result = [];
        const [year, month, day] = lastDate.split('-').map(Number);
        
        const date = new Date(year, month - 1, day);
        
        for (let i = 1; i <= count; i++) {
            date.setDate(date.getDate() + 1);
            const nextYear = date.getFullYear();
            const nextMonth = date.getMonth() + 1;
            const nextDay = date.getDate();
            result.push(`${nextYear}-${nextMonth}-${nextDay}`);
        }
        
        return result;
    }
    
    function createChart() {
        const selectedYear = yearSelect.value;
        const selectedDataType = dataTypeSelect.value;
        
        // Filter out invalid data rows and check the structure
        const validData = weatherData.filter(row => 
            row && typeof row === 'object' && 
            row.Year && row.Month && row.Day && 
            !isNaN(row.Year) && !isNaN(row.Month) && !isNaN(row.Day)
        );
        
        if (validData.length === 0) {
            console.error('No valid data found');
            return;
        }
        
        // Filter data for the selected year if not "all"
        const filteredData = selectedYear === 'all' 
            ? validData 
            : validData.filter(row => row.Year === parseInt(selectedYear));
        
        // Sort data by year, month, and day
        const sortedData = [...filteredData];
        sortedData.sort((a, b) => {
            if (a.Year !== b.Year) {
                return a.Year - b.Year;
            }
            if (a.Month !== b.Month) {
                return a.Month - b.Month;
            }
            return a.Day - b.Day;
        });
        
        // Format dates for x-axis (include year only if showing all years)
        const labels = selectedYear === 'all'
            ? sortedData.map(row => `${row.Year}-${row.Month}-${row.Day}`)
            : sortedData.map(row => `${row.Month}-${row.Day}`);
        
        // Generate 8 future dates for the projection
        const futureDays = 8;
        let futureDates = [];
        
        if (labels.length > 0) {
            const lastDate = selectedYear === 'all'
                ? `${sortedData[sortedData.length - 1].Year}-${sortedData[sortedData.length - 1].Month}-${sortedData[sortedData.length - 1].Day}`
                : `${selectedYear}-${sortedData[sortedData.length - 1].Month}-${sortedData[sortedData.length - 1].Day}`;
                
            futureDates = generateFutureDates(lastDate, futureDays);
            
            // Add future dates to labels
            if (selectedYear === 'all') {
                labels.push(...futureDates);
            } else {
                // For specific year, just show month-day
                labels.push(...futureDates.map(date => {
                    const parts = date.split('-');
                    return `${parts[1]}-${parts[2]}`;
                }));
            }
        }
        
        // Prepare datasets based on selected data type
        const datasets = [];
        
        if (selectedDataType === 'temperature' || selectedDataType === 'both') {
            // Extract temperature data
            const maxTempData = sortedData.map(row => row['Maximum temperature (Degree C)']);
            const minTempData = sortedData.map(row => row['Minimum temperature (Degree C)']);
            
            // Calculate 5-day exponential moving averages for historical data
            const maxTempEMA = calculateEMA(maxTempData, 5);
            const minTempEMA = calculateEMA(minTempData, 5);
            
            // Project moving averages into the future
            const projectedMaxTemp = [...maxTempData];
            const projectedMinTemp = [...minTempData];
            
            // Add null values for the future dates (actual data)
            for (let i = 0; i < futureDays; i++) {
                projectedMaxTemp.push(null);
                projectedMinTemp.push(null);
            }
            
            // Project the moving averages 8 days into the future
            // First, calculate the last valid EMA value
            let lastValidMaxEMA = maxTempEMA[maxTempEMA.length - 1];
            let lastValidMinEMA = minTempEMA[minTempEMA.length - 1];
            
            // Create projected EMA arrays
            const projectedMaxEMA = [...maxTempEMA];
            const projectedMinEMA = [...minTempEMA];
            
            // Add projections for the next 8 days
            for (let i = 0; i < futureDays; i++) {
                projectedMaxEMA.push(lastValidMaxEMA);
                projectedMinEMA.push(lastValidMinEMA);
            }
            
            // Add actual temperature datasets
            datasets.push({
                label: 'Maximum Temperature (°C)',
                data: projectedMaxTemp,
                borderColor: 'rgba(255, 99, 132, 1)',
                backgroundColor: 'rgba(255, 99, 132, 0.2)',
                yAxisID: 'y-temperature',
                tension: 0.1
            });
            
            datasets.push({
                label: 'Minimum Temperature (°C)',
                data: projectedMinTemp,
                borderColor: 'rgba(54, 162, 235, 1)',
                backgroundColor: 'rgba(54, 162, 235, 0.2)',
                yAxisID: 'y-temperature',
                tension: 0.1
            });
            
            // Add exponential moving average datasets including projections
            datasets.push({
                label: 'Max Temp 5-Day EMA',
                data: projectedMaxEMA,
                borderColor: 'rgba(0, 0, 0, 1)',
                borderWidth: 2,
                borderDash: [5, 5],
                fill: false,
                pointRadius: 0,
                yAxisID: 'y-temperature',
                tension: 0.4
            });
            
            datasets.push({
                label: 'Min Temp 5-Day EMA',
                data: projectedMinEMA,
                borderColor: 'rgba(0, 0, 0, 0.7)',
                borderWidth: 2,
                borderDash: [5, 5],
                fill: false,
                pointRadius: 0,
                yAxisID: 'y-temperature',
                tension: 0.4
            });
        }
        
        if (selectedDataType === 'rainfall' || selectedDataType === 'both') {
            const rainfallData = sortedData.map(row => row['Rainfall amount (millimetres)']);
            
            // Add null values for future dates
            const projectedRainfall = [...rainfallData];
            for (let i = 0; i < futureDays; i++) {
                projectedRainfall.push(null);
            }
            
            datasets.push({
                label: 'Rainfall (mm)',
                data: projectedRainfall,
                borderColor: 'rgba(0, 0, 0, 1)',
                backgroundColor: 'rgba(0, 0, 0, 0.7)',
                type: 'bar',
                yAxisID: 'y-rainfall'
            });
        }
        
        // Chart configuration
        const config = {
            type: 'line',
            data: {
                labels: labels,
                datasets: datasets
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                interaction: {
                    mode: 'index',
                    intersect: false,
                },
                stacked: false,
                scales: {
                    x: {
                        title: {
                            display: true,
                            text: selectedYear === 'all' 
                                ? 'Date (Year-Month-Day)' 
                                : 'Date (Month-Day)'
                        }
                    }
                },
                plugins: {
                    title: {
                        display: true,
                        text: selectedYear === 'all' 
                            ? 'Weather Data (All Years)' 
                            : `Weather Data for ${selectedYear}`
                    },
                    tooltip: {
                        callbacks: {
                            label: function(context) {
                                let label = context.dataset.label || '';
                                if (label) {
                                    label += ': ';
                                }
                                if (context.parsed.y !== null) {
                                    label += context.parsed.y;
                                }
                                return label;
                            }
                        }
                    }
                }
            }
        };
        
        // Add specific scales based on data type
        if (selectedDataType === 'temperature' || selectedDataType === 'both') {
            config.options.scales['y-temperature'] = {
                type: 'linear',
                display: true,
                position: 'left',
                title: {
                    display: true,
                    text: 'Temperature (°C)'
                }
            };
        }
        
        if (selectedDataType === 'rainfall' || selectedDataType === 'both') {
            config.options.scales['y-rainfall'] = {
                type: 'linear',
                display: true,
                position: 'right',
                title: {
                    display: true,
                    text: 'Rainfall (mm)'
                },
                min: 0,
                max: 40,
                grid: {
                    drawOnChartArea: selectedDataType === 'both' ? false : true,
                }
            };
        }
        
        // Destroy previous chart if it exists
        if (weatherChart) {
            weatherChart.destroy();
        }
        
        // Create new chart
        weatherChart = new Chart(ctx, config);
    }
});
