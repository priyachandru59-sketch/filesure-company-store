
async function loadCompanyData() {
    try {
        const response = await fetch("filings.json");

        if (!response.ok) {
            throw new Error("Unable to load company data.");
        }

        const data = await response.json();
        const filings = data.filings;

        function parseDate(date) {
            if (!date) return null;

            if (date.includes("/")) {
                const [day, month, year] = date.split("/");
                return new Date(`${year}-${month}-${day}T00:00:00`);
            }

            return new Date(`${date}T00:00:00`);
        }

        function toLakhs(value, unit) {
            if (unit === "rupees") return value / 100000;
            if (unit === "crores") return value * 100;
            if (unit === "lakhs") return value;
            return null;
        }

        // Remove duplicate filing records
        const uniqueFilings = [];
        const seen = new Set();

        filings.forEach(filing => {
            const date = parseDate(filing.filed);
            const key = [
                filing.id,
                filing.form,
                filing.financial_year,
                date ? date.getTime() : filing.filed
            ].join("|");

            if (!seen.has(key)) {
                seen.add(key);
                uniqueFilings.push(filing);
            }
        });

        // Select the latest account version for each year
        const accounts = {};

        uniqueFilings
            .filter(f => f.form === "Accounts")
            .forEach(filing => {
                const year = filing.financial_year;

                if (
                    !accounts[year] ||
                    (filing.note === "Revised" &&
                     accounts[year].note !== "Revised")
                ) {
                    accounts[year] = filing;
                }
            });

        const financialData = Object.entries(accounts)
            .map(([year, filing]) => ({
                year,
                revenue: toLakhs(filing.revenue, filing.unit),
                profit: toLakhs(filing.profit, filing.unit)
            }))
            .sort((a, b) =>
                Number(a.year.substring(0, 4)) -
                Number(b.year.substring(0, 4))
            );
        console.table(financialData);

        // Company overview
        document.getElementById("company-details").innerHTML = `
            <h3>${data.company}</h3>
            <p>Company filing and financial history</p>
            <p>Total unique filings: ${uniqueFilings.length}</p>
            <p>Financial years available: ${financialData.length}</p>
        `;
        // Financial trend explanation
        // Financial summary
        const latest = financialData[financialData.length - 1];
        const first = financialData[0];

        document.getElementById("financial-summary").innerHTML = `
            <div class="summary-grid">
                <div class="summary-card">
                    <h3>Latest Revenue</h3>
                    <p>₹${latest.revenue.toFixed(2)} Lakhs</p>
                </div>
                <div class="summary-card">
                    <h3>Latest Profit</h3>
                    <p>₹${latest.profit.toFixed(2)} Lakhs</p>
                </div>
                <div class="summary-card">
                    <h3>First Recorded Revenue</h3>
                    <p>₹${first.revenue.toFixed(2)} Lakhs</p>
                </div>
            </div>
        `;

        // Financial chart
     
new Chart(document.getElementById("financial-chart"), {
    type: "line",
    data: {
        labels: financialData.map(f => f.year),
        datasets: [
            {
                label: "Revenue (₹ Lakhs)",
                data: financialData.map(f => f.revenue),
                borderColor: "#2563eb",
                backgroundColor: "#2563eb",
                yAxisID: "y",
                tension: 0.3
            },
            {
                label: "Profit (₹ Lakhs)",
                data: financialData.map(f => f.profit),
                borderColor: "#16a34a",
                backgroundColor: "#16a34a",
                yAxisID: "y1",
                tension: 0.3
            }
        ]
    },
    options: {
        responsive: true,
        maintainAspectRatio: false,
        interaction: {
            mode: "index",
            intersect: false
        },
        scales: {
            y: {
                type: "linear",
                position: "left",
                title: {
                    display: true,
                    text: "Revenue (₹ Lakhs)"
                }
            },
            y1: {
                type: "linear",
                position: "right",
                title: {
                    display: true,
                    text: "Profit (₹ Lakhs)"
                },
                grid: {
                    drawOnChartArea: false
                }
            }
        }
    }
});
// Financial insights
document.getElementById("financial-insight").innerHTML = `
    <h3>Financial Insights</h3>
    <p>Revenue decreased during 2019-20 and dropped sharply in 2023-24.</p>
    <p>The company recovered strongly in 2024-25, reaching ₹1124.60 Lakhs in revenue.</p>
    <p>The company recorded losses in 2016-17 and 2019-20.</p>
    <p>Financial accounts for 2020-21 are missing from the available records.</p>
`;
  
        // Company timeline
        const timeline = [...uniqueFilings].sort((a, b) =>
            parseDate(a.filed) - parseDate(b.filed)
        );

        document.getElementById("timeline-content").innerHTML =
            timeline.map(f => `
                <div class="timeline-item">
                    <strong>${f.form}</strong>
                    <p>Filed: ${f.filed}</p>
                    <p>Financial year: ${f.financial_year || "Not applicable"}</p>
                </div>
            `).join("");

        // Detect data quality issues
        const alerts = [];

        const duplicateCount = filings.length - uniqueFilings.length;

        if (duplicateCount > 0) {
            alerts.push(
                `Duplicate records: ${duplicateCount} duplicate filing was excluded from the timeline and calculations.`
            );
        }

        const years = financialData.map(f => f.year);
        const firstYear = Number(years[0].substring(0, 4));
        const lastYear = Number(years[years.length - 1].substring(0, 4));

        for (let year = firstYear; year < lastYear; year++) {
            const label = `${year}-${String(year + 1).slice(-2)}`;

            if (!years.includes(label)) {
                alerts.push(`Missing financial accounts for ${label}.`);
            }
        }

        if (uniqueFilings.some(f => f.note === "Revised")) {
            alerts.push(
                "Revised accounts found. The revised figures are used instead of the earlier version."
            );
        }

        if (filings.some(f => f.unit === "rupees" || f.unit === "crores")) {
            alerts.push(
                "Mixed financial units detected. All financial figures have been converted into ₹ lakhs."
            );
        }

        const unusualDates = filings.filter(f =>
            f.filed && !/^\d{4}-\d{2}-\d{2}$/.test(f.filed)
        );

        if (unusualDates.length > 0) {
            alerts.push(
                "Different date formats detected. Dates are normalized for comparison."
            );
        }

        const loanRegistered = uniqueFilings.find(
            f => f.form === "Loan registered"
        );

        const loanRepaid = uniqueFilings.find(
            f => f.form === "Loan repaid"
        );

        if (
            loanRegistered &&
            loanRepaid &&
            parseDate(loanRepaid.filed) < parseDate(loanRegistered.filed)
        ) {
            alerts.push(
                "Loan chronology issue: the repayment filing date is earlier than the loan registration date. Both records are retained for review."
            );
        }

        for (let i = 1; i < financialData.length; i++) {
            const previous = financialData[i - 1];
            const current = financialData[i];

            const change =
                ((current.revenue - previous.revenue) /
                Math.abs(previous.revenue)) * 100;

            if (change < -50) {
                alerts.push(
                    `Revenue dropped by ${Math.abs(change).toFixed(1)}% between ${previous.year} and ${current.year}. This needs investigation.`
                );
            }
        }

        if (financialData.some(f => f.profit < 0)) {
            alerts.push(
                "Loss-making financial years detected. Negative profit figures are preserved."
            );
        }

        document.getElementById("alerts-content").innerHTML =
            alerts.map(alert => `
                <div class="alert-item">⚠️ ${alert}</div>
            `).join("");

    } catch (error) {
        document.getElementById("company-details").innerHTML =
            `<p>Unable to load company data: ${error.message}</p>`;
    }
}

loadCompanyData();
