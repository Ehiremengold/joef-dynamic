// The words of every guided tour in the portal, in one place so they can be
// reworded without touching the pages. Each `target` matches a
// data-tour="…" attribute on the page; see components/portal/GuideTour.tsx.
// Steps whose target isn't on screen (a tab someone can't see, an empty
// list) are skipped, so one tour serves teachers and admins alike.
//
// House style: short sentences, no em dashes.
import type { TourStep } from "@/components/portal/GuideTour";
import { isAdmin, isSuperAdmin } from "./roles";
import type { StaffRole } from "./types";

// ------------------------------------------------------------------
// Public pages
// ------------------------------------------------------------------

export const PORTAL_HOME_TOUR: TourStep[] = [
  {
    title: "Welcome to the JDC Portal",
    text: "Tests, results and school records for Joef Dynamic College all live here. There are three areas: one for children applying to join, one for current students and one for staff. This short tour shows you which one is yours.",
  },
  {
    target: "area-entrance",
    title: "Common Entrance, for new applicants",
    text: "Parents and children applying to the school start here. No account is needed. Type the child's name and a parent's phone number, enter the access code the school gives you on test day, and the entrance test begins.",
  },
  {
    target: "area-cbt",
    title: "Student CBT & Results, for current students",
    text: "Students sign in with their admission number (e.g. JDCL-00123) and the 6-digit PIN from the school. Here they sit the class tests their teachers open and see every score they've got.",
  },
  {
    target: "area-staff",
    title: "Staff Section, for teachers and admins",
    text: "Teachers and administrators sign in with their school email and password. This is where exams are set, results are checked, attendance and report cards are filled in, and students are promoted at the end of a session.",
  },
  {
    title: "Need this again?",
    text: "Every page has a “How this page works” button at the top, and every staff tab has a “How this tab works” button. Press one any time to replay its tour.",
  },
];

export const ENTRANCE_TOUR: TourStep[] = [
  {
    title: "Taking the Common Entrance Test",
    text: "This page is for children applying to join the school. It takes about a minute to register, then the test starts straight away on this device.",
  },
  {
    target: "entrance-name",
    title: "The candidate's name",
    text: "Type the child's full name exactly as it should appear on their result.",
  },
  {
    target: "entrance-phone",
    title: "A parent's phone number",
    text: "The school uses this to contact you about the result.",
  },
  {
    target: "entrance-code",
    title: "The access code",
    text: "The school gives you this code on test day. Without it the test will not open.",
  },
  {
    target: "entrance-submit",
    title: "Register & continue",
    text: "You'll be given a candidate number, so write it down. Then choose the test and press Start. Questions come one at a time: press Next to move on, or a question number below to jump to it. The “Time left” clock stays at the top of the screen and answers save as you go. Press “Submit test” when you are done to see the score.",
  },
];

export const STUDENT_SIGNIN_TOUR: TourStep[] = [
  {
    title: "Student sign in",
    text: "This is the student area for class tests and results. You need two things from the school: your admission number and your PIN.",
  },
  {
    target: "student-admission",
    title: "Your admission number",
    text: "It looks like JDCL-00123. You'll find it on your PIN slip or report card.",
  },
  {
    target: "student-pin",
    title: "Your PIN",
    text: "A 6-digit secret number. Don't share it. After 5 wrong tries, sign-in is paused for 15 minutes to stop anyone guessing it. If you've forgotten it, ask your class teacher or the school office: they can give you a new one in seconds, which also lifts the pause.",
  },
  {
    target: "student-signin",
    title: "Sign in",
    text: "Once you're in, you'll see the tests open for your class and all your past results.",
  },
];

export const STUDENT_AREA_TOUR: TourStep[] = [
  {
    target: "student-tabs",
    title: "Two things you can do",
    text: "“Take a test” shows the tests your teachers have opened for your class. “My results” has your report cards (once the school releases each term's results) and every test you've taken with your score, and lets you go through a test's answers once your teacher opens them.",
  },
  {
    target: "student-reports",
    title: "My report cards",
    text: "Your report sheet for each term the school has released, and a session report that puts the terms together. View opens it to print or save; Download saves it. Parents can check results here with your admission number and PIN.",
  },
  {
    target: "student-results",
    title: "My results",
    text: "Every test you've taken, with your score and the date. Under Answers it says “Not open yet” until your teacher lets the class see the answers.",
  },
  {
    target: "student-see-answers",
    title: "See answers",
    text: "Go through this test question by question: what you chose, the correct answer, and whether you got it right, wrong or left it blank.",
  },
  {
    target: "review-filter",
    title: "Just the ones you missed",
    text: "Show every question, or only the ones you got wrong or left blank, to see what to revise.",
  },
  {
    target: "student-test-picker",
    title: "Choose a test",
    text: "Pick a test from the list. It shows how many questions it has and how many minutes you get. Then press Start test.",
  },
  {
    target: "student-upcoming",
    title: "Coming up",
    text: "Tests your teachers have scheduled, with the date and time (Lagos time). When the time comes, the test moves up to the list above and you can start it.",
  },
  {
    title: "While you're in a test",
    text: "You see one question at a time: pick an answer, then press Next (or Previous to go back). Below the question, every question is listed by number: filled-in numbers are answered, empty ones aren't, and pressing a number takes you to that question. The “Time left” clock stays at the top of the screen; it turns gold with 5 minutes left and red in the last minute, and at zero your test is submitted automatically. Every answer saves as you go, so if the power or network goes, sign in again and you'll carry on where you stopped. Press “Submit test” when you have finished.",
  },
  {
    target: "student-signout",
    title: "Sign out when you're done",
    text: "Always sign out on a shared computer so nobody else can take a test as you.",
  },
];

export const STAFF_SIGNIN_TOUR: TourStep[] = [
  {
    title: "Staff sign in",
    text: "Teachers and administrators sign in here with their school email and password. Accounts are created by an administrator. There is no sign-up form.",
  },
  {
    target: "staff-email",
    title: "Your school email",
    text: "Use the email the administrator set up your account with.",
  },
  {
    target: "staff-password",
    title: "Your password",
    text: "Forgotten it? Ask an administrator. They can give you a new password from Staff accounts.",
  },
];

// ------------------------------------------------------------------
// Staff dashboard: the tabs at a glance
// ------------------------------------------------------------------

/** The staff dashboard tour; what it says depends on what the viewer can do. */
export function staffDashboardTour(role: StaffRole): TourStep[] {
  const admin = isAdmin(role);
  return [
    {
      title: admin ? "Your staff dashboard" : "Your teacher dashboard",
      text: admin
        ? "As an administrator you can run the whole portal. Each tab at the top is one job. This tour shows what each one is for. Inside every tab, the “How this tab works” button walks you through its buttons in detail."
        : "This is where you set tests, check results and look after your class. Each tab at the top is one job. Inside every tab, the “How this tab works” button walks you through it in detail.",
    },
    {
      target: "current-term",
      title: "The current term",
      text: admin
        ? "Attendance, report cards and results open on this term for everyone. Press “Change” to go to Sessions & terms."
        : "Attendance, report cards and results open on this term. An administrator moves it on at the start of each term.",
    },
    {
      target: "tab-exams",
      title: "Exams & questions",
      text: "Create class tests and entrance tests, add the questions, then open a test so students can sit it. You can watch who is sitting it, give extra time and download the results.",
    },
    {
      target: "tab-results",
      title: "Results",
      text: "Every score from every test in one list, with filters, answer slips and transcripts.",
    },
    {
      target: "tab-students",
      title: "Students",
      text: "The student roster: add students, put them in classes, reset PINs and download transcripts.",
    },
    {
      target: "tab-classes",
      title: "Classes",
      text: "Campuses, classes and arms, each class's class teacher, the subjects each class takes and who teaches each one. A class teacher gets Attendance and Report cards for their class; a subject teacher enters the term scores of their subjects. Assign them here.",
    },
    {
      target: "tab-sessions",
      title: "Sessions & terms",
      text: "The school calendar: sessions, their terms, which term is current, and the “next term begins” date on report sheets.",
    },
    {
      target: "tab-scores",
      title: "Term scores",
      text: "Each subject's CA and exam marks for the term. They print on report sheets and transcripts.",
    },
    {
      target: "tab-attendance",
      title: "Attendance",
      text: "Each term's total school days and how many days each student was present. These print on the report card.",
    },
    {
      target: "tab-reports",
      title: "Report cards",
      text: "Class teachers rate each student's effective areas and write a comment for the term.",
    },
    {
      target: "tab-promotion",
      title: "Promotion & graduation",
      text: "At the end of a session, move a class up to the next class in one go, or graduate an SS3 class. Any move can be undone. Admins only.",
    },
    {
      target: "tab-team",
      title: "Staff accounts",
      text: "Add teachers and admins, change roles, fix names and turn accounts off when someone leaves.",
    },
    {
      target: "tab-approvals",
      title: "Approvals",
      text: isSuperAdmin(role)
        ? "Changes to student and staff records, and deletions of someone else's exams, waiting for your decision. The number on the tab is how many are waiting."
        : "Where your edits to student and staff records, and exam deletion requests, wait for a super admin. See what was decided here.",
    },
    {
      target: "staff-change-password",
      title: "Change my password",
      text: "Set your own password at any time. You'll need your current one. If you were given a password by an admin, change it to one only you know.",
    },
    {
      target: "staff-signout",
      title: "Sign out",
      text: "Sign out when you're finished, especially on a shared school computer.",
    },
  ];
}

// ------------------------------------------------------------------
// One tour per staff tab, from its "How this tab works" button
// ------------------------------------------------------------------

function examsTour(role: StaffRole): TourStep[] {
  const admin = isAdmin(role);
  return [
    {
      title: "Exams & questions",
      text: admin
        ? "Everything about tests happens here. You can add to anyone's exam. Deleting an exam or a question someone else made goes to a super admin for approval, under the Approvals tab."
        : "Everything about tests happens here. You set tests for the classes you teach (as class or subject teacher), and see and control only the tests you create and their results. Other teachers' tests, questions and answers aren't shown to you.",
    },
    {
      target: "exams-entrance",
      title: "Entrance access code",
      text: "Applicants need this code to start the common entrance test. Type a code and press Save code ahead of time. On test day press Activate (release) so candidates can register, and press Deactivate (revoke) when the exam is over.",
    },
    {
      target: "exams-new",
      title: "Create an exam",
      text: "Give it a title (e.g. First Term Mathematics), choose Class test for a class or Common entrance for applicants, pick the class and how many minutes students get. New exams start hidden, so students can't see them until you're ready.",
    },
    {
      // The filters only show once there is an exam, so this step is for an empty tab.
      unless: "exams-filter",
      title: "Your exams will appear here",
      text: "Each exam you create gets a card with: a switch that shows whether students can see it (Open, Scheduled or Hidden), Date & time, Questions (paste a whole set from Word or add one at a time), Sittings (who is taking it now, extra time, retakes), Download results and Delete. Create one, then press “How this tab works” again to see each button.",
    },
    {
      target: "exams-drafts",
      title: "Questions not added yet",
      text: "Tests where you typed questions but didn't add them. Press a test's name to find it, then open its Questions: what you typed is there, ready to check and add, or to discard.",
    },
    {
      target: "exams-filter",
      title: "Find an exam",
      text: "Type part of a title to search, or narrow the list by class (or Common entrance) and by status: open to students now, scheduled for later, hidden, or past its closing time. The list shows 20 exams a page.",
    },
    {
      target: "exams-batch-send",
      title: "Send several to Term scores",
      text: "Send a class's tests to the term score sheet in one go. Choose the class, the term, and CA or exam, then tick the tests and check each one's subject (it is guessed from the title). Each ticked test shows how many marks it would add or replace before anything is saved, and two tests can't go into the same subject. Class teachers see only their own classes.",
    },
    {
      target: "exams-list",
      title: "All exams",
      text: "The exams that match your search and filters, newest first, 20 a page. The badge shows the class (or Entrance), with the number of questions and the time allowed. The icons on each card edit its title, class and duration, and open its Questions, Date & time, Sittings and How students did, or Send it to Term scores: point at one to see its name.",
    },
    {
      target: "exam-open",
      title: "Open, scheduled or hidden",
      text: "Ticked means students can see the test: Open if they can start it now, Scheduled if it has a date and time still to come, Closed once its closing time has passed. A test with no questions stays out of students' sight even when ticked. Saving a date and time ticks it for you. Untick it to hide a test or call it off. Only switch a test on once its questions are ready.",
    },
    {
      target: "exam-details",
      title: "Edit title, class, duration & shuffling",
      // (The shuffle switches have their own step below, shown while this panel is open.)
      text: "The pencil changes the test's name, which class sits it, and how many minutes they get, without deleting it and typing the questions in again. Results already sat stay as they are. It also turns shuffling on or off: each pupil gets the questions and the options in their own order, so classmates can't share answers. A test that refers to a passage or to other questions keeps its question order, and options like “All of the above” stay in place.",
    },
    {
      target: "exam-questions",
      title: "Questions",
      text: "Opens the question list. Choose “Paste questions” to paste a whole set from Word at once: end every question with an “Answer: B” line, check the preview, then press Add. Or choose “Add one question” and tick the correct option. The boxes show text as students will see it, and anything pasted from Word keeps its styling. The correct answer shows in green, and each question has Edit and Remove. Questions you type but haven't added, and changes you haven't saved, are kept on this computer, so they come back if the page reloads or your sign-in ends; they're removed when you sign out. If the test was changed in another tab, on another device or by someone else since you opened it, your save is refused rather than overwriting their questions: what you typed stays, so you can add it again.",
    },
    {
      target: "exam-draft",
      title: "Questions not added yet",
      text: "You typed questions for this test (or changed one) and haven't added or saved them yet. Press here to open them.",
    },
    {
      target: "question-draft",
      title: "Brought back for you",
      text: "What you typed on an earlier visit, kept on this computer. Check it, then press Add (or Save changes), or discard it. If the question you were changing has since been changed by someone else, you can add your version as a new question instead.",
    },
    {
      target: "question-edit-draft",
      title: "Changes not saved",
      text: "You started changing this question and didn't save. Press Edit to see your changes and save or cancel them.",
    },
    {
      target: "question-toolbar",
      title: "Formatting and symbols",
      text: "B, U and I make words bold, underlined or italic. x² and x₂ make superscripts and subscripts, as in x² or H₂O: press one, type, then press it again to go back to normal, or select words already typed and press it. Symbols adds √, π, ±, Greek letters and chemistry arrows where the cursor is. Ctrl+B, Ctrl+I, Ctrl+U and Ctrl+Z work too.",
    },
    {
      target: "exam-schedule",
      title: "Date & time",
      text: "Set when the exam takes place, e.g. 12 Oct 2026 · 10:00 AM (Lagos time). Saving it is all you need: students see the test under “Coming up” straight away, and the Start button appears by itself at that time. Without a date and time, the switch alone decides.",
    },
    {
      target: "exam-shuffle",
      title: "Shuffling",
      text: "Give each pupil the questions, and (if you choose) each question's options, in their own order, so classmates can't share answers. Question shuffling is on for new tests; option shuffling is off unless you turn it on. Marking is the same either way. A test that refers to a passage, a diagram or other questions keeps its question order, and options like “All of the above” stay in place.",
    },
    {
      target: "sitting-alerts",
      title: "Alert when a pupil leaves",
      text: "Opening Sittings starts watching the test, and it keeps watching even if you close Sittings or change tab, for as many tests as you open. Within a few seconds of a pupil leaving (another app or tab, leaving full screen, or a locked phone), a red box pops up in the corner with their name and the time, it beeps, and the tab title flashes. Press “Seen” once you have checked on them. On a phone, keep the portal open: the screen stays on while you watch. A test nobody has sat for half an hour stops being watched by itself.",
    },
    {
      target: "leave-watching",
      title: "What you are watching",
      text: "The tests being watched for pupils leaving. Untick “Beep too” for silence (it applies to every test). “Stop watching” ends it for all of them. On a computer, “Alert me in other tabs too” lets the portal show a notification while you are using another tab or app.",
    },
    {
      target: "sitting-left",
      title: "Left the test",
      text: "In red: how often a pupil left the test (another app or tab, leaving full screen, or a locked phone) and for how long in all. “Stayed on the test” means they never left. It isn't proof on its own: a power cut or a call can cause it, so ask before deciding.",
    },
    {
            target: "exam-sittings",
      title: "Sittings",
      text: "Who is taking the test right now, with their time left and how many they've answered. In red: if they have left the test (another app or tab, or a locked phone), how often and for how long. If someone lost time to a power cut, give them +5 or +10 minutes. Below that is everyone who has finished, with their score. The exam's owner can press “Allow retake”, which deletes that score so the student can sit it again.",
    },
    {
      target: "exam-results",
      title: "How students did",
      text: "The class's results for this test: the average, highest and lowest score and every student's score, plus the switch that lets students see their answers. Open it and press “How this works” there for each part.",
    },
    {
      target: "exam-send",
      title: "Send to Term scores",
      text: "Put this test's CBT results on the term score sheet. Choose the term, the subject, and whether it counts as CA (out of 40) or exam (out of 60): a score of 32/40 becomes CA 32 or exam 48. You see every student's mark before anything is saved. Marks already entered are kept unless you tick Replace. Class teachers send for their own class, admins for any class, either for any term.",
    },
    {
      target: "exam-download",
      title: "Download results",
      text: "A PDF of everyone's scores for this exam, ready to print.",
    },
    {
      target: "exam-delete",
      title: admin ? "Delete or request deletion" : "Delete",
      text: "Deletes the exam and its questions. Results students already got are kept. On an exam that isn't yours this becomes “Request deletion” and a super admin decides.",
    },
    {
      target: "exam-viewonly",
      title: "View only",
      text: "This exam belongs to another teacher. You can look at its questions and download results, but not change it.",
    },
  ];
}

function resultsTour(role: StaffRole): TourStep[] {
  return [
    {
      target: "results-filters",
      title: "Find results",
      text: "Search a student's or candidate's name, or narrow the list by class, year and type (class test or common entrance). The list updates as you type.",
    },
    {
      target: "results-table",
      title: "Every score",
      text: "Each row is one test someone sat: the test, their class, the year, the score and percentage, and when they submitted, with how long they took and whether they left the test (another app or tab) and for how long. Use the page numbers below the table to see more.",
    },
    {
      target: "results-answers",
      title: "Answers",
      text: "This student's test question by question: what they chose, what was right, and which they got wrong or left blank.",
    },
    {
      target: "results-slip",
      title: "Slip",
      text: "A PDF of this one attempt with the student's score, ready to print or send to a parent.",
    },
    {
      target: "results-transcript",
      title: "Transcript",
      text: "A PDF of all the student's results across terms and sessions.",
    },
    ...(isSuperAdmin(role)
      ? [
          {
            title: "Deleting a result",
            text: "A result can only be deleted once its exam has been deleted, and only by a super admin. To clear a single score instead, use “Allow retake” under the exam's Sittings.",
          },
        ]
      : []),
  ];
}

const STUDENTS_TOUR: TourStep[] = [
  {
    target: "students-add",
    title: "Add a student",
    text: "Enter their full name, then choose the campus and class. The admission number is optional: leave it empty and the next JDCL number is used. If the name looks like a student already in the portal, you're asked first, so nobody is added twice (a returning student is promoted, not added). A 6-digit PIN is made and shown once at the top of the roster. Give it to the student with their admission number.",
  },
  {
    target: "students-search",
    title: "Find students",
    text: "Search by name, then narrow the list. Campus and Class: choose a campus to pick one of its classes and arms (e.g. Obalende · JS2A), or leave the campus open to see a level on every campus. Status: the list opens on students at school now; choose “Left or graduated” to see graduates (marked Graduated with the session they finished) and leavers, or “Everyone”. Picking a past session switches Status to “Everyone”, so students who have left or graduated since are included. Entry year: the year they joined. In school during: pick a session, or one term of it. The current one lists every active student; a past one lists the students with results recorded then. The count shows how many match, and “Clear filters” starts again.",
  },
  {
    target: "students-include-left",
    title: "Pupils who have left",
    text: "The list shows pupils at school now. Press this to include pupils who have left, graduated or been deactivated, for example to find one you deactivated by mistake and press Reactivate. Admins only.",
  },
  {
    target: "students-table",
    title: "The roster",
    text: "Admission number, name, class, entry year and whether the student is active.",
  },
  {
    target: "student-class",
    title: "Put a student in a class",
    text: "Choose the exact class and arm (e.g. Obalende · JS1A). This puts them on that class's attendance, report card and promotion lists. Only admins can move a pupil; teachers see the class here.",
  },
  {
    target: "student-edit",
    title: "Edit",
    text: "Correct a student's details: name, admission number, gender, date of birth, phone, address or entry year. An admin's change goes to a super admin for approval, with a reason if you want to give one; a super admin's is saved straight away. While a change is waiting, the student shows “Change pending”.",
  },
  {
    target: "student-pin",
    title: "Reset PIN",
    text: "For a student who forgot their PIN. The old one stops working and the new one is shown to you once. Admins, and the pupil's class teacher.",
  },
  {
    target: "student-active",
    title: "Deactivate",
    text: "For a student who has left. You're asked first, with their admission number and class, so you pick the right one when two pupils share a name. They can no longer sign in and drop off class lists, but their results are kept. Press “Undo” in the message at the top of the list straight after if it was a mistake. Later, set Status to “Left or graduated”, find them, and press Reactivate. Admins only.",
  },
  {
    target: "student-subjects",
    title: "Subjects",
    text: "Untick any of their class's subjects this student doesn't take, so it is left off their report card. If they already have a mark for it this term, you're asked first, because saving deletes it (marks from other terms stay). It's the same as the “Takes it” box on Term scores. Put them in a class first.",
  },
  {
    target: "student-delete",
    title: "Delete",
    text: "For a record that shouldn't exist, such as a duplicate. You're shown everything that goes with it first (marks, attendance, report comments). Every deletion needs a reason and is kept in the Approvals history. An admin's waits for a super admin's approval; a super admin's happens straight away (with the admission number typed to confirm when there's history). It can't be undone, so for a student who has left, use Deactivate instead: it keeps their history.",
  },
  {
    target: "student-transcript",
    title: "Transcript",
    text: "A PDF of all the student's results.",
  },
];

const CLASSES_TOUR: TourStep[] = [
  {
    target: "classes-campuses",
    title: "Campuses",
    text: "The school's campuses (Ikoyi, Obalende). Add one with the box below the list. Removing a campus removes its classes too.",
  },
  {
    target: "classes-subjects",
    title: "Subject catalog",
    text: "Every subject the school teaches. Senior subjects can be tagged Science, Art or Commercial. Add a subject here first, then give it to the classes that take it. The × here takes a subject off every class, so you're shown which classes (and any pupils marked as not taking it) and asked first. A subject with term marks can't be removed: take it off the classes that no longer offer it instead.",
  },
  {
    target: "classes-add",
    title: "Add a class",
    text: "Choose the campus and level, and type an arm if the level has more than one (e.g. A, B, Gold). Leave the arm empty for a single class.",
  },
  {
    target: "class-teacher",
    title: "Class teacher",
    text: "Choose who looks after this class. That teacher can then fill in its attendance, write its report cards, look after its pupils' records, and enter the scores of any subject with no subject teacher yet.",
  },
  {
    target: "class-subject-teacher",
    title: "Subject teachers",
    text: "Press Subjects to see the class's subjects. Choose who teaches each one: that teacher enters its term scores for this class (typed in, or sent from their tests). Until one is chosen, the class teacher does. Any admin can change it at any time.",
  },
  {
    target: "class-subjects",
    title: "The class's subjects",
    text: "Opens the subjects this class takes. Pick one from “Add a subject” to add it, or press × to take one off. A subject added here prints on the report sheet after the class's existing subjects.",
  },
  {
    target: "class-remove",
    title: "Remove a class",
    text: "Students in it keep their level but are no longer linked to a class. Their past results are kept.",
  },
];

const SESSIONS_TOUR: TourStep[] = [
  {
    title: "The school calendar",
    text: "At the start of each new session, add the session, add its terms, then make First Term current. At the start of every later term, make that term current.",
  },
  {
    target: "sessions-current",
    title: "Where the portal is",
    text: "The current term. Attendance, report cards and results open on it for everyone, and it shows at the top of every staff page.",
  },
  {
    target: "sessions-add",
    title: "Add a session",
    text: "The next session's name is suggested for you (e.g. 2027/2028). Press the button to add it.",
  },
  {
    target: "sessions-add-term",
    title: "Add a term",
    text: "Each session shows its three terms. A term not created yet has an Add button.",
  },
  {
    target: "sessions-date",
    title: "Next term begins",
    text: "The date printed at the bottom of this term's report sheets. Pick it and click away to save.",
  },
  {
    target: "sessions-make-current",
    title: "Make current",
    text: "Moves the whole portal on to this term. Its session becomes the current session too.",
  },
  {
    target: "sessions-release",
    title: "Release results to pupils",
    text: "Tick when this term's marks and report cards are finished. Pupils (and parents, with the child's login) can then see and download the term's report sheet and their session report. Untick to hide them again.",
  },
];

function scoresTour(role: StaffRole): TourStep[] {
  return [
    {
      title: "Term scores",
      text: isAdmin(role)
        ? "Enter or correct any class's CA and exam marks for a term. They print on report sheets and transcripts, and make up the class average. You can change any term, including past ones."
        : "Enter the CA and exam marks of the subjects you teach (and, as a class teacher, any of your class's subjects with no subject teacher yet). They print on report sheets and transcripts, and make up the class average. You can change any term, including past ones.",
    },
    {
      target: "scores-term",
      title: "Term",
      text: "Opens on the current term. Choose an earlier term to correct it.",
    },
    {
      target: "scores-class",
      title: "Class",
      text: isAdmin(role) ? "Any class." : "The classes you teach in, as class teacher or subject teacher.",
    },
    {
      target: "scores-subjects",
      title: "Subjects",
      text: "Each subject the class takes, with how many students have marks (e.g. 25/30). Pick one to open its sheet. The number turns green when everyone is done. As a class teacher you also see subjects another teacher marks, labelled “read only”.",
    },
    {
      target: "scores-readonly",
      title: "Read only",
      text: "This subject has its own subject teacher, who enters its marks. As the class teacher you can see them, but not change them.",
    },
    {
      target: "scores-table",
      title: "Type the marks",
      text: "CA and exam for each student. The total and grade fill in as you type. Press Enter to go down the column. Already have them in Excel? Click the first student's CA box and paste the column; paste two columns (CA, then exam) to fill both. A mark outside the range turns red. Leave both boxes empty to remove a student's mark.",
    },
    {
      target: "scores-takes",
      title: "Who takes this subject",
      text: "Untick “Takes it” for a pupil who doesn't offer this subject. Their mark for it this term is removed (you're asked first if there is one), and the subject no longer shows on their report sheet. Tick it again to put it back. A mark from a term they did take it stays on that term's sheet. Admins, the class teacher and the subject's teacher can do this, for pupils in the class now (others see it greyed). It's the same setting as the Subjects button on the Students page.",
    },
    {
      target: "scores-save",
      title: "Save",
      text: "Saves the marks you changed, and only those. If someone else saved marks for the same students while you were typing, nothing is saved: their marks are shown, yours are kept, and those students are highlighted so you can check them and save again. If you switch subject, class or term with marks not saved, you'll be asked first.",
    },
  ];
}

function approvalsTour(role: StaffRole): TourStep[] {
  const decides = isSuperAdmin(role);
  return [
    {
      title: "Approvals",
      text: decides
        ? "Record edits and exam deletions made by admins wait here for you. Nothing is changed until you approve it."
        : "Changes you ask for wait here for a super admin. Nothing is changed until they approve it.",
    },
    {
      target: "approvals-records",
      title: "Record changes",
      text: decides
        ? "Each request shows the record, every field's old and new value (or, for a deletion, everything that would go with the student), the reason and who asked. Approve applies it straight away; Reject leaves the record as it is. If the record was changed again after the request was made, an edit isn't applied, so nothing newer is overwritten."
        : "Each of your requests, with the old and new values and whether it's waiting, approved or rejected.",
    },
    {
      target: "exams-approvals",
      title: "Exam deletions",
      text: decides
        ? "Requests to delete someone else's exam or question, with the reason given. Approve deletes it; Reject keeps it."
        : "Your requests to delete someone else's exam or question, and what was decided.",
    },
  ];
}

function attendanceTour(role: StaffRole): TourStep[] {
  return [
    {
      title: "Attendance",
      text: isAdmin(role)
        ? "Enter attendance for any class. The numbers print on each student's report card for the term."
        : "Enter attendance for the classes you are class teacher of. The numbers print on each student's report card for the term.",
    },
    {
      target: "att-term",
      title: "Term",
      text: "Opens on the current term. Choose an earlier term to correct it.",
    },
    {
      target: "att-class",
      title: "Class",
      text: "The class you are entering attendance for.",
    },
    {
      target: "att-total",
      title: "Total school days",
      text: "How many days the school opened this term. Enter this first, because nobody's days present can go above it.",
    },
    {
      target: "att-table",
      title: "Days present",
      text: "How many days each student came to school.",
    },
    {
      target: "att-save",
      title: "Save attendance",
      text: "Saves the whole class at once. Nothing is saved until you press it.",
    },
  ];
}

const REPORTS_TOUR: TourStep[] = [
  {
    title: "Report cards",
    text: "The class teacher's part of each report sheet. The marks and the principal's comment come from the results by themselves. Only the class's own class teacher can write here. Anyone else can read.",
  },
  {
    target: "rc-term",
    title: "Term",
    text: "Opens on the current term.",
  },
  {
    target: "rc-class",
    title: "Class",
    text: "The class whose reports you are writing.",
  },
  {
    target: "rc-broadsheet",
    title: "Class broadsheet",
    text: "The whole class on one sheet for the term chosen above: each pupil's CA, exam, total and grade in every subject, then their overall total, average, grade and position, with each subject's class average at the bottom. It prints on landscape pages; a class with many subjects carries on across extra pages with the names repeated. View opens it in a new tab to check, then print or save it; Download saves the PDF.",
  },
  {
    target: "rc-list",
    title: "Students",
    text: "Pick a student to open their report. A green tick means every rating and the comment are done.",
  },
  {
    unless: "rc-ratings",
    title: "Writing a report",
    text: "Once you pick a student, rate each effective area (such as Punctuality and Neatness) as Excellent, Very Good or Good, write a short comment, and press Save report. The comment prints with the class teacher's name on the report sheet, even when an admin corrects it. Above the report you can print or download the student's report sheet for the term, and their session report.",
  },
  {
    target: "rc-ratings",
    title: "Effective areas",
    text: "Rate each area, such as Punctuality and Neatness, as Excellent, Very Good or Good.",
  },
  {
    target: "rc-comment",
    title: "Teacher's comment",
    text: "A short comment about the student's term. It prints with the class teacher's name on the report sheet.",
  },
  {
    target: "rc-save",
    title: "Save report",
    text: "Saves this student's report. Then pick the next student from the list. The button stays at the bottom of the screen while you scroll.",
  },
  {
    target: "rc-results",
    title: "Check their results",
    text: "The marks on this student's report sheet for the term, with each subject's total and grade and their overall, to check before viewing or printing the sheet. If a mark is wrong, correct it under Term scores (the subject's teacher, or an admin), then come back here: the corrected mark shows here and on the report sheet.",
  },
  {
    target: "rc-print",
    title: "View or download the report sheet",
    text: "This student's report sheet for the term chosen above: their marks, grades, attendance, your ratings and comment, and the principal's comment. View opens it in a new tab to read through, then print or save it; Download saves the PDF. It shows what's saved, so press Save report first. If no marks have been entered for the term yet, it says so.",
  },
  {
    target: "rc-session",
    title: "Session report",
    text: "The whole session on one sheet: each subject's 1st, 2nd and 3rd term marks, the session total, average and grade, the class average, the year's attendance, and the latest term's comments (the principal's exactly as on that term's own sheet). Terms without marks yet show a dash, so it can be printed before the Third Term is done.",
  },
];

export const PROMOTION_TOUR: TourStep[] = [
  {
    title: "Promoting and graduating",
    text: "Do this once a year, after the Third Term results, attendance and report cards are finished. Every class moves up, and SS3 graduates. Past results are kept, and old report sheets still show the class the student was in that term.",
  },
  {
    target: "promo-progress",
    title: "What's left to do",
    text: "Every class that still has students to move into the session, with how many. SS3 classes show how many are still to graduate. Press a class to open it. When a class is done it drops off this list.",
  },
  {
    target: "promo-session",
    title: "1. The new session",
    text: "The session your students are moving into, e.g. 2026/2027. It's chosen for you: during Third Term it's the next session, and once a new session has started it's that session.",
  },
  {
    target: "promo-class",
    title: "2. The class you're promoting",
    text: "Any class. Promotion is for admins only.",
  },
  {
    target: "promo-target",
    title: "3. Where they go",
    text: "The next class on the same campus is picked for you (JS1 A to JS2 A, BS5 to JS1). Change it if the whole class is moving somewhere else.",
  },
  {
    target: "promo-table",
    title: "4. Check each student",
    text: "Everyone is set to Promote. Change a student to Repeat to keep them in this class, choose a different class for a student changing campus or arm, or choose “Not now” to decide later. Students who joined in the new session start on “Not now” because they are already in the right class. SS3 students are set to Graduate, which marks them as having left. An SS3 class only lists the students who finished SS3 last session: students promoted into SS3 for the new session aren't shown, so they stay.",
  },
  {
    target: "promo-submit",
    title: "5. Promote or graduate",
    text: "Press the button and confirm. Everyone moves together. If anything goes wrong, nobody is moved.",
  },
  {
    target: "promo-done",
    title: "Made a mistake?",
    text: "Students you've already moved are listed here. Press Undo to put a student back in this class.",
  },
];

function teamTour(role: StaffRole): TourStep[] {
  return [
    {
      target: "team-add",
      title: "Add a staff member",
      text: "Enter their full name, school email and role. Leave the password empty and the portal makes one; it's shown once with a Copy button. Give it to them privately. They can change it after signing in, under “Change my password”.",
    },
    {
      title: "Roles",
      text: isSuperAdmin(role)
        ? "Teachers set their own exams and look after their class. Administrators also run students, classes, sessions and accounts. Super admins can do everything, approve deletions and decide who else is a super admin."
        : "Teachers set their own exams and look after their class. Administrators also run students, classes, sessions and accounts. Only a super admin can make or change a super admin.",
    },
    {
      target: "team-search",
      title: "Find someone",
      text: "Search by name or email.",
    },
    {
      target: "team-table",
      title: "Every account",
      text: "Everyone who can sign in, with their role and whether the account is active. The newest accounts are on the last page.",
    },
    {
      target: "team-role",
      title: "Change a role",
      text: "Pick a new role and confirm. Nobody can change their own role.",
    },
    {
      target: "team-rename",
      title: "Edit details",
      text: "Correct a staff member's name or email. The email is how they sign in, so that changes too. An admin's change goes to a super admin for approval; a super admin's is saved straight away. Report cards already signed keep the name they were signed with.",
    },
    {
      target: "team-password",
      title: "Reset password",
      text: "For someone who has forgotten their password. The portal makes a new one and shows it to you once, with a Copy button. Give it to them privately. Their old password stops working straight away. Admins can reset teachers' passwords; only a super admin can reset an administrator's.",
    },
    {
      target: "team-active",
      title: "Deactivate",
      text: "For someone who has left. They can no longer sign in, but their exams and reports are kept. Reactivate turns the account back on.",
    },
  ];
}

export type StaffTab =
  | "exams"
  | "results"
  | "students"
  | "classes"
  | "sessions"
  | "scores"
  | "attendance"
  | "reports"
  | "promotion"
  | "team"
  | "approvals";

/** The "How this tab works" tour for each staff tab. */
export function staffTabTour(tab: StaffTab, role: StaffRole): TourStep[] {
  switch (tab) {
    case "exams":
      return examsTour(role);
    case "results":
      return resultsTour(role);
    case "students":
      return STUDENTS_TOUR;
    case "classes":
      return CLASSES_TOUR;
    case "sessions":
      return SESSIONS_TOUR;
    case "scores":
      return scoresTour(role);
    case "attendance":
      return attendanceTour(role);
    case "reports":
      return REPORTS_TOUR;
    case "promotion":
      return PROMOTION_TOUR;
    case "team":
      return teamTour(role);
    case "approvals":
      return approvalsTour(role);
  }
}

/** Inside a test, from its "How this test works" button (never by itself: the clock is running). */
export const TEST_TOUR: TourStep[] = [
  {
    target: "test-rules",
    title: "The rules",
    text: "Copying the questions is turned off. The test runs in full screen where your device allows it (not on iPhones). Leaving the test (another app or tab, leaving full screen, or locking your phone) is recorded with how long you were away, and your teacher sees it. Your questions and options may be in a different order from your classmates'.",
  },
  {
    target: "test-fullscreen",
    title: "Back to full screen",
    text: "You left full screen, so the questions are hidden and it was recorded. Press the button to carry on. The clock keeps running.",
  },
  {
    target: "test-left",
    title: "You left the test",
    text: "How many times you have left this test. Your teacher sees this, with how long you were away. Stay on this page until you submit.",
  },
  {
    target: "test-timer",
    title: "Time left",
    text: "Your time, always at the top of the screen. It turns gold with 5 minutes left and red in the last minute. At zero your test is submitted automatically.",
  },
  {
    target: "test-question",
    title: "One question at a time",
    text: "Pick an answer by pressing it. Your answer saves straight away, and you can change it any time before you submit.",
  },
  {
    target: "test-move",
    title: "Next and Previous",
    text: "Press Next to go on to the next question, or Previous to go back.",
  },
  {
    target: "test-grid",
    title: "All your questions",
    text: "Every question by number. Filled-in numbers are answered, empty ones aren't, and the one with a gold ring is on screen now. Press a number to go straight to that question.",
  },
  {
    target: "test-submit",
    title: "Submit test",
    text: "When you have finished, press Submit test. You'll be told if any question has no answer before it is sent.",
  },
];

/** Inside an exam's "How students did" panel, from its "How this works" button. */
export const EXAM_RESULTS_TOUR: TourStep[] = [
  {
    target: "exam-review-switch",
    title: "Let students see their answers",
    text: "Off at first, so students see only their score. Tick it once everyone has sat the test: each student can then look through it under My results, question by question, with the correct answers. Untick it to hide the answers again.",
  },
  {
    target: "exam-score-summary",
    title: "The class at a glance",
    text: "How many sat the test, and the average, highest and lowest score as a percentage.",
  },
  {
    target: "exam-student-results",
    title: "Each student",
    text: "Every student's score, best first. Press Answers to see what they chose for each question and what was right.",
  },
  {
    target: "review-filter",
    title: "Just the ones they missed",
    text: "In a student's answers, show every question or only the ones they got wrong or left blank.",
  },
];
