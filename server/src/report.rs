//! Reads the Borrower's own Credit Report (ADR 0004). The file is read in memory and never saved.
//! Only the CrediTrack sample layout is supported so far; each real bureau layout needs its own reader.

use crate::logic::{Day, Loan, Repayment, add_months, rs};
use chrono::{Days, NaiveDate};
use pdf_extract::{Document, MediaBox, OutputDev, OutputError, Transform, output_doc};
use serde::Serialize;

pub const MAX_BYTES: usize = 5 * 1024 * 1024;
const MAX_PAGES: usize = 40;
const TITLE: &str = "CrediTrack sample credit report";
const FORMAT: &str = "%-d %b %Y";

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Report {
    pub date: Day,
    pub name: String,
    pub bureau: String,
    pub score: i32,
    pub score_max: i32,
    pub loans: Vec<Loan>,
}

/// What went wrong, as a key the app turns into a sentence.
pub type Problem = &'static str;

/// Ali Raza's fictional report, dated around `today` so the demo never goes stale.
pub fn sample_text(today: Day) -> String {
    let (rozi, qist) = (today + Days::new(2), today + Days::new(5));
    let day = |d: Day| d.format(FORMAT).to_string();
    let mut out = vec![
        TITLE.to_string(),
        "Fictional person, lenders and amounts, for demonstration only".into(),
        format!("Report date: {}", day(today - Days::new(4))),
        "Name: Ali Raza".into(),
        "Issued by: Sample bureau (fictional)".into(),
        "Official score: 412 out of 600".into(),
    ];
    let mut loan = |n: usize, lender: &str, kind: &str, borrowed: i64, taken: Day, first: Day, each: i64, months: std::ops::Range<i32>| {
        out.extend([format!("Loan {n}"), format!("Lender: {lender}"), format!("Type: {kind}"), format!("Amount borrowed: {}", rs(borrowed)), format!("Taken on: {}", day(taken))]);
        for (i, m) in months.enumerate() {
            let due = day(add_months(first, m));
            let state = if m < 0 { format!("Paid {due}") } else { "Not paid".into() };
            out.push(format!("Repayment {}: {due} | {} | {state}", i + 1, rs(each)));
        }
    };
    loan(1, "Rozi Credit", "App loan", 16_500, add_months(rozi, -2) + Days::new(9), rozi, 4_500, -1..3);
    loan(2, "Qistly", "Buy now, pay later", 36_400, add_months(qist, -3), qist, 5_200, -2..5);
    out.push("End of report".into());
    out.join("\n")
}

/// The PDF's text. Damaged files can make the PDF library panic, so that is caught too.
pub fn read_pdf(bytes: &[u8]) -> Result<String, Problem> {
    if bytes.len() > MAX_BYTES {
        return Err("too_big");
    }
    if !bytes.starts_with(b"%PDF") {
        return Err("not_pdf");
    }
    let read = || -> Result<String, Problem> {
        let mut doc = Document::load_mem(bytes).map_err(|_| "not_pdf")?;
        if doc.is_encrypted() {
            return Err("locked_pdf");
        }
        if doc.get_pages().len() > MAX_PAGES {
            return Err("too_big");
        }
        spell_out_widths(&mut doc);
        let mut lines = Lines::default();
        output_doc(&doc, &mut lines).map_err(|_| "not_pdf")?;
        Ok(lines.text)
    };
    std::panic::catch_unwind(read).unwrap_or(Err("not_pdf"))
}

/// A font may give letter widths as a range ("76 to 79 are 261 wide") or as a list. pdf-extract 0.12 forgets the last
/// letter of a range, which puts false spaces in words ("P aid"). Both forms mean the same, so ranges become lists.
fn spell_out_widths(doc: &mut Document) {
    use pdf_extract::Object::{self, Array, Integer};
    let mut budget = 200_000; // more letters than any real font has, so a hostile file cannot fill the memory
    for object in doc.objects.values_mut() {
        let Ok(Ok(widths)) = object.as_dict_mut().map(|d| d.get_mut(b"W").and_then(Object::as_array_mut)) else { continue };
        let mut out = vec![];
        let mut rest = &widths[..];
        while let [first, second, ..] = rest {
            match (first, second, rest.get(2)) {
                (Integer(a), Integer(b), Some(w)) if (0..=65_535).contains(a) && (*a..=65_535).contains(b) && b - a < budget => {
                    budget -= b - a + 1;
                    out.extend([Integer(*a), Array(vec![w.clone(); (b - a + 1) as usize])]);
                    rest = &rest[3..];
                }
                _ => {
                    out.extend([first.clone(), second.clone()]);
                    rest = &rest[2..];
                }
            }
        }
        *widths = out;
    }
}

/// One line of text per printed line. A gap of a quarter of the letter height is a space.
#[derive(Default)]
struct Lines {
    text: String,
    end: f64,
    y: f64,
}
impl OutputDev for Lines {
    fn begin_page(&mut self, _: u32, _: &MediaBox, _: Option<(f64, f64, f64, f64)>) -> Result<(), OutputError> {
        self.text.push('\n');
        self.end = f64::MAX;
        Ok(())
    }
    fn output_character(&mut self, at: &Transform, width: f64, _: f64, size: f64, c: &str) -> Result<(), OutputError> {
        let height = (size * at.m22).abs();
        if (at.m32 - self.y).abs() > height * 0.5 {
            self.text.push('\n');
        } else if at.m31 > self.end + height * 0.25 {
            self.text.push(' ');
        }
        self.text.push_str(c);
        self.y = at.m32;
        self.end = at.m31 + width * (size * at.m11).abs();
        Ok(())
    }
    fn end_page(&mut self) -> Result<(), OutputError> {
        Ok(())
    }
    fn begin_word(&mut self) -> Result<(), OutputError> {
        Ok(())
    }
    fn end_word(&mut self) -> Result<(), OutputError> {
        Ok(())
    }
    fn end_line(&mut self) -> Result<(), OutputError> {
        Ok(())
    }
}

pub fn parse(text: &str) -> Result<Report, Problem> {
    let lines: Vec<String> = text.lines().map(|l| l.split_whitespace().collect::<Vec<_>>().join(" ")).filter(|l| !l.is_empty()).collect();
    if lines.is_empty() {
        return Err("no_text");
    }
    if !lines.iter().any(|l| l.eq_ignore_ascii_case(TITLE)) {
        return Err("unknown_layout");
    }
    let is_loan = |l: &str| l.strip_prefix("Loan ").is_some_and(|n| n.parse::<u32>().is_ok());
    let mut starts: Vec<usize> = lines.iter().enumerate().filter(|(_, l)| is_loan(l)).map(|(i, _)| i).collect();
    if starts.is_empty() {
        return Err("no_loans");
    }
    starts.push(lines.len());
    let head = &lines[..starts[0]];
    let (score, max) = field(head, "Official score")?.split_once(" out of ").ok_or("bad_report")?;
    let (score, score_max): (i32, i32) = (score.parse().map_err(|_| "bad_report")?, max.parse().map_err(|_| "bad_report")?);
    if !(1..=1000).contains(&score_max) || !(0..=score_max).contains(&score) {
        return Err("bad_report");
    }
    Ok(Report {
        date: day(field(head, "Report date")?)?,
        name: field(head, "Name")?.chars().take(60).collect(),
        bureau: field(head, "Issued by")?.chars().take(60).collect(),
        score,
        score_max,
        loans: starts.windows(2).map(|w| loan(&lines[w[0] + 1..w[1]])).collect::<Result<_, _>>()?,
    })
}

fn field<'a>(lines: &'a [String], label: &str) -> Result<&'a str, Problem> {
    lines.iter().find_map(|l| l.strip_prefix(label)?.strip_prefix(':')).map(str::trim).filter(|v| !v.is_empty()).ok_or("bad_report")
}
fn day(s: &str) -> Result<Day, Problem> {
    NaiveDate::parse_from_str(s.trim(), "%d %b %Y").map_err(|_| "bad_report")
}
fn money(s: &str) -> Result<i64, Problem> {
    let n: i64 = s.trim().strip_prefix("Rs ").ok_or("bad_report")?.replace(',', "").parse().map_err(|_| "bad_report")?;
    if (1..=100_000_000).contains(&n) { Ok(n) } else { Err("bad_report") }
}
fn loan(b: &[String]) -> Result<Loan, Problem> {
    let mut repayments = vec![];
    for l in b.iter().filter(|l| l.starts_with("Repayment ")) {
        let parts: Vec<&str> = l.split_once(':').ok_or("bad_report")?.1.split('|').map(str::trim).collect();
        let [due, amount, state] = parts[..] else { return Err("bad_report") };
        let paid_on = match state {
            "Not paid" => None,
            s => Some(day(s.strip_prefix("Paid ").ok_or("bad_report")?)?),
        };
        repayments.push(Repayment { id: 0, due: day(due)?, amount: money(amount)?, paid_on });
    }
    if repayments.is_empty() {
        return Err("bad_report");
    }
    Ok(Loan {
        id: 0,
        lender: field(b, "Lender")?.chars().take(60).collect(),
        source: "report".into(),
        kind: if field(b, "Type")?.to_lowercase().starts_with("buy now") { "bnpl" } else { "app" }.into(),
        borrowed: money(field(b, "Amount borrowed")?)?,
        taken: day(field(b, "Taken on")?)?,
        repayments,
    })
}
