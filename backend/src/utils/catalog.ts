// Languages the app offers, with well-known artists to browse for each.
export const CATALOG: Record<string, string[]> = {
  Telugu: ["Sid Sriram", "S. Thaman", "Devi Sri Prasad", "Anurag Kulkarni", "Shreya Ghoshal", "M. M. Keeravani", "S. P. Balasubrahmanyam", "Chinmayi"],
  Hindi: ["Arijit Singh", "Shreya Ghoshal", "Jubin Nautiyal", "Neha Kakkar", "Atif Aslam", "Pritam", "Kishore Kumar", "Lata Mangeshkar"],
  Tamil: ["Anirudh Ravichander", "A. R. Rahman", "Sid Sriram", "Yuvan Shankar Raja", "Harris Jayaraj", "Ilaiyaraaja", "Dhee", "G. V. Prakash"],
  Urdu: ["Atif Aslam", "Rahat Fateh Ali Khan", "Nusrat Fateh Ali Khan", "Ali Sethi", "Abida Parveen", "Asim Azhar", "Momina Mustehsan"],
  English: ["Taylor Swift", "The Weeknd", "Ed Sheeran", "Billie Eilish", "Justin Bieber", "Ariana Grande", "Coldplay", "Eminem"],
  Punjabi: ["Diljit Dosanjh", "AP Dhillon", "Sidhu Moose Wala", "Karan Aujla", "Guru Randhawa", "B Praak"],
  Kannada: ["Vijay Prakash", "Sanjith Hegde", "Rajesh Krishnan", "Arjun Janya", "B. Ajaneesh Loknath"],
  Malayalam: ["K. J. Yesudas", "Vineeth Sreenivasan", "Sushin Shyam", "K. S. Chithra", "Hesham Abdul Wahab"],
};

export const LANGUAGES = Object.keys(CATALOG);
