type ExerciseCategory = "Lower Body" | "Upper Push" | "Upper Pull" | "Core";

interface LabFaqItem {
  question: string;
  answer: string;
}

interface LabExerciseMeta {
  slug: string;
  fileId: string;
  category: ExerciseCategory;
  cameraView: string;
  primaryMuscles: readonly string[];
  answerSummary: string;
  faqs: readonly LabFaqItem[];
}

const LAB_EXERCISES_META: readonly LabExerciseMeta[] = [
  {
    slug: "squat",
    fileId: "squat",
    category: "Lower Body",
    cameraView: "Side profile",
    primaryMuscles: ["Quadriceps", "Glutes", "Core"],
    answerSummary:
      "FITAI evaluates Squat depth using the hip-knee-ankle angle (knee_angle <= 100 deg marks the active bottom phase) while checking side-view torso lean (<= 42 deg) and horizontal knee-over-toe travel.",
    faqs: [
      {
        question: "What knee angle counts as a full Squat rep in FITAI?",
        answer:
          "Standing readiness starts above 160 degrees, controlled descent runs between 100 and 160 degrees, and reaching 100 degrees or lower triggers the active bottom phase before returning to standing.",
      },
      {
        question: "How much forward torso lean is safe during a Squat?",
        answer:
          "FITAI classifies 0 to 42 degrees of torso lean as Correct, 42 to 52 degrees as Warning, and above 52 degrees as Danger to help limit lower-back shear.",
      },
      {
        question: "Can I log Squats without turning on the camera?",
        answer:
          "Yes. Every workout session provides complete manual logging parity so you can record sets, reps, and RPE without camera tracking.",
      },
    ],
  },
  {
    slug: "push-up",
    fileId: "push_up",
    category: "Upper Push",
    cameraView: "Side & front profile",
    primaryMuscles: ["Pectorals", "Anterior Deltoids", "Triceps", "Core"],
    answerSummary:
      "FITAI tracks Push-up repetitions through elbow flexion angle from lockout down to the active bottom zone while checking hip sag or pike alignment and hand-width symmetry.",
    faqs: [
      {
        question: "Which body faults does FITAI detect during Push-ups?",
        answer:
          "The biomechanical referee checks signed_hip_y_diff from a side camera for hip sag or piking, and hand_width_ratio from a front angle to verify even shoulder spacing.",
      },
      {
        question: "Where is Push-up pose inference processed?",
        answer:
          "Keypoint detection and angle evaluation run locally in your browser using ONNX Runtime Web and a 3-phase state machine, without streaming camera frames to an inference server.",
      },
      {
        question: "How does FITAI adjust Push-ups if wrist or shoulder pain is reported?",
        answer:
          "Reporting an active injury triggers Injury Guard, halts the session, and routes your 4-week roadmap toward safe recovery and lower-load alternatives.",
      },
    ],
  },
  {
    slug: "plank",
    fileId: "plank",
    category: "Core",
    cameraView: "Side & front profile",
    primaryMuscles: ["Transverse Abdominis", "Rectus Abdominis", "Shoulders"],
    answerSummary:
      "FITAI scores Plank as a timed hold: timing activates once body incline is at or below 35 degrees, while five biomechanical rules monitor hip alignment, elbow angle, shoulder stack, and hand width.",
    faqs: [
      {
        question: "When does FITAI pause or start the Plank timer?",
        answer:
          "If body_incline_angle exceeds 35 degrees from horizontal, the state stays idle and pauses timing; at 35 degrees or below, timing and live form checks run continuously.",
      },
      {
        question: "What hip alignment range keeps a Plank in the Correct zone?",
        answer:
          "FITAI checks normalized hip deviation (signed_hip_y_diff) relative to the shoulder-ankle line: 0 to 0.11 is Correct, 0.11 to 0.20 triggers Warning, and above 0.20 triggers Danger.",
      },
      {
        question: "What elbow angle is recommended for a forearm Plank?",
        answer:
          "An elbow angle between 70 and 110 degrees keeps the forearm stacked stably beneath the shoulder joint.",
      },
    ],
  },
  {
    slug: "glute-bridge",
    fileId: "glute_bridge",
    category: "Lower Body",
    cameraView: "Side profile",
    primaryMuscles: ["Glutes", "Hamstrings", "Core"],
    answerSummary:
      "FITAI tracks Glute Bridge reps via hip extension angle from a side view, flagging insufficient hip lift and lower-back hyperextension at the top of each rep.",
    faqs: [
      {
        question: "What primary joint angle drives Glute Bridge rep counting?",
        answer:
          "Glute Bridge uses the shoulder-hip-knee angle to track floor rest, hip drive transition, and full bridge lockout.",
      },
      {
        question: "How does FITAI guard against lower-back hyperextension?",
        answer:
          "The line-deviation rule monitors whether the hips rise excessively above the shoulder-knee alignment line at the peak of the movement.",
      },
      {
        question: "Why does FITAI track vertical hip travel on Glute Bridge?",
        answer:
          "Required vertical travel confirms genuine hip lift from the floor baseline before a rep is counted.",
      },
    ],
  },
  {
    slug: "lunge",
    fileId: "lunge",
    category: "Lower Body",
    cameraView: "Side profile",
    primaryMuscles: ["Quadriceps", "Glutes", "Adductors"],
    answerSummary:
      "FITAI evaluates Lunge repetitions through front knee_angle flexion and checks side-profile torso lean and knee alignment to protect the knee joint and maintain upright balance.",
    faqs: [
      {
        question: "What angles does FITAI check on a Lunge?",
        answer:
          "Primary rep phases use knee_angle, while form rules guard excessive forward torso lean and forward knee drift past the ankle.",
      },
      {
        question: "Which camera angle works best for Lunge form feedback?",
        answer:
          "Place the camera in a side profile view so shoulder, hip, knee, and ankle keypoints remain clearly separated throughout the split stance.",
      },
      {
        question: "What if unilateral lunges cause knee discomfort?",
        answer:
          "Flagging knee soreness in FITAI triggers Injury Guard to swap high-stress movements and cap training intensity during recovery.",
      },
    ],
  },
  {
    slug: "chair-dips",
    fileId: "chair_dips",
    category: "Upper Push",
    cameraView: "Side profile",
    primaryMuscles: ["Triceps Brachii", "Anterior Deltoids", "Lower Chest"],
    answerSummary:
      "FITAI evaluates Chair Dips depth via elbow angle flexion from a side profile while guarding shoulder stress through hip-to-wrist distance and torso posture checks.",
    faqs: [
      {
        question: "Why does hip-to-wrist distance matter on Chair Dips?",
        answer:
          "Letting the hips drift too far forward from the hands places excessive anterior shear on the shoulder capsule.",
      },
      {
        question: "How does FITAI verify full dip range of motion?",
        answer:
          "Elbow flexion angle tracks descent from lockout into the active zone alongside vertical hip travel from the starting baseline.",
      },
      {
        question: "Can Chair Dips be swapped automatically on shoulder soreness?",
        answer:
          "Yes. Flagging shoulder discomfort triggers Injury Guard to replace aggravating pressing movements.",
      },
    ],
  },
  {
    slug: "jumping-jacks",
    fileId: "jumping_jacks",
    category: "Lower Body",
    cameraView: "Front profile",
    primaryMuscles: ["Deltoids", "Calves", "Hip Abductors"],
    answerSummary:
      "FITAI evaluates Jumping Jacks repetitions using bilateral shoulder abduction from a front camera while checking foot-stance spread and full overhead arm reach.",
    faqs: [
      {
        question: "How does FITAI count Jumping Jacks reps?",
        answer:
          "Average left and right shoulder abduction angle tracks arms-at-sides rest through full overhead active extension and back.",
      },
      {
        question: "Which camera placement is recommended for Jumping Jacks?",
        answer:
          "A front profile view lets the 17-keypoint detector measure both arms and ankle spread simultaneously.",
      },
      {
        question: "Does FITAI check whether both feet jump wide enough?",
        answer:
          "Yes, the stance-width ratio compares ankle separation to shoulder width during the active phase.",
      },
    ],
  },
  {
    slug: "lateral-raise",
    fileId: "lateral_raise",
    category: "Upper Push",
    cameraView: "Front profile",
    primaryMuscles: ["Lateral Deltoids", "Upper Trapezius"],
    answerSummary:
      "FITAI measures Lateral Raise reps via shoulder abduction angle from a front camera view, checking elbow bend, arm symmetry, and torso sway.",
    faqs: [
      {
        question: "What joint angle defines a Lateral Raise rep in FITAI?",
        answer:
          "FITAI measures shoulder abduction angle between the torso line (hip-shoulder) and upper arm (shoulder-wrist).",
      },
      {
        question: "Why does FITAI flag overly bent elbows on Lateral Raises?",
        answer:
          "Excessive elbow bending shortens the lever arm and shifts load away from the lateral deltoid; maintaining a slight soft bend keeps tension consistent.",
      },
      {
        question: "What camera angle is required for Lateral Raises?",
        answer:
          "Front view is best so both arms, shoulders, and wrists can be compared simultaneously for symmetry.",
      },
    ],
  },
  {
    slug: "leg-raise",
    fileId: "leg_raise",
    category: "Core",
    cameraView: "Side profile",
    primaryMuscles: ["Lower Rectus Abdominis", "Hip Flexors"],
    answerSummary:
      "FITAI tracks Lying Leg Raise reps via leg elevation incline from a side view while checking knee straightness and hip control throughout the movement.",
    faqs: [
      {
        question: "What primary metric drives Lying Leg Raise rep counting?",
        answer:
          "Leg elevation angle relative to horizontal tracks lying rest, transition lift, and peak active raise.",
      },
      {
        question: "Why does FITAI monitor knee angle during Leg Raises?",
        answer:
          "Bending the knees excessively reduces core lever arm and shifts effort away from the lower abdominals.",
      },
      {
        question: "Which camera angle works best for Lying Leg Raises?",
        answer:
          "Place the camera in a side profile view so shoulder, hip, knee, and ankle landmarks stay visible across the full floor sweep.",
      },
    ],
  },
  {
    slug: "side-plank",
    fileId: "side_plank",
    category: "Core",
    cameraView: "Front profile",
    primaryMuscles: ["Obliques", "Quadratus Lumborum", "Gluteus Medius"],
    answerSummary:
      "FITAI scores Side Plank as a timed hold: timing activates once shoulder-hip-ankle alignment stays straight while guarding against hip sag and torso twist.",
    faqs: [
      {
        question: "When does FITAI start and pause the Side Plank timer?",
        answer:
          "Timing runs only when the body holds a horizontal side-plank posture with straight shoulder-hip-ankle alignment.",
      },
      {
        question: "What form faults does FITAI detect during Side Plank?",
        answer:
          "The formula engine monitors hip sag below the shoulder-ankle line and shoulder-hip rotational twist.",
      },
      {
        question: "How is Side Plank progress logged?",
        answer:
          "Clean hold seconds accumulate automatically and sync into your workout telemetry at set completion.",
      },
    ],
  },
  {
    slug: "sit-up",
    fileId: "sit_up",
    category: "Core",
    cameraView: "Side profile",
    primaryMuscles: ["Rectus Abdominis", "Hip Flexors"],
    answerSummary:
      "FITAI counts Sit-up repetitions using torso incline angle from a side view while checking peak sit-up height and neck alignment.",
    faqs: [
      {
        question: "What fault does neck alignment catch during Sit-ups?",
        answer:
          "Pulling the chin forcefully toward the chest strains the cervical spine; FITAI flags excessive ear-shoulder-hip deviation.",
      },
      {
        question: "Which landmarks measure Sit-up range of motion?",
        answer:
          "Shoulder and hip keypoints measure torso incline from lying rest through active top flexion.",
      },
      {
        question: "Are timed holds and counted core exercises tracked differently?",
        answer:
          "Yes. Counted movements like Sit-up use the 3-phase rep state machine, whereas Plank uses a timed hold evaluator.",
      },
    ],
  },
  {
    slug: "tree-pose",
    fileId: "tree_pose",
    category: "Lower Body",
    cameraView: "Front profile",
    primaryMuscles: ["Quadriceps", "Gluteus Medius", "Core", "Ankle Stabilizers"],
    answerSummary:
      "FITAI scores Tree Pose as a timed balance hold from a front view, verifying raised-leg knee bend, straight standing leg, and upright torso balance.",
    faqs: [
      {
        question: "How does FITAI verify Tree Pose balance hold?",
        answer:
          "It checks that one leg bends into Tree Pose while the standing leg stays straight and the torso remains upright.",
      },
      {
        question: "Which camera angle is required for Tree Pose?",
        answer:
          "A front profile view is recommended so both legs, hips, and shoulders are visible for balance checks.",
      },
      {
        question: "Does the timer pause if I lose torso alignment?",
        answer:
          "Yes, excessive lateral torso lean or dropping the raised leg pauses the hold timer until posture is restored.",
      },
    ],
  },
];

export { LAB_EXERCISES_META };
export type { ExerciseCategory, LabExerciseMeta, LabFaqItem };
