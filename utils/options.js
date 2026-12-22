const genders = ['Man', 'Woman', 'Nonbinary']

const options = {
  gender: genders,
  interestedIn: genders,
  sexuality: ['Straight', 'Gay', 'Lesbian', 'Bisexual', 'Allosexual', 'Androsexual', 'Asexual', 'Bicurious', 'Demisexual', 'Gynesexual', 'Omnisexual', 'Pansexual', 'Queer', 'Questioning', 'Sapphic'],
  ethnicity: ['Black/African Descent', 'East Asian', 'Hispanic/Latino', 'Middle Eastern', 'Native American', 'Pacific Islander', 'South Asian', 'Southeast Asian', 'White/Caucasian', 'Other', 'Prefer not to say'],
  religion: ['Agnostic', 'Atheist', 'Buddhist', 'Catholic', 'Christian', 'Hindu', 'Jewish', 'Muslim', 'Sikh', 'Spiritual', 'Other'],
  intent: ['Life partner', 'Long-term relationship', 'Long-term relationship, open to short', 'Short-term relationship, open to long', 'Short-term relationship', 'Figuring out my dating goals'],
  relationshipType: ['Monogamy', 'Non-monogamy', 'Figuring out my relationship type']
}

const visibility = {
  lastName: false, gender: true, pronouns: true, height: true, sexuality: true, ethnicity: true, religion: true,
  interestedIn: false, intent: true, relationshipType: true, job: false, hometown: false, city: true
}

module.exports = { options, visibility }
