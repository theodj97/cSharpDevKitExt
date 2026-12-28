using Lib;

namespace App.NTests;

[TestFixture]
public class CalculatorTests
{
    [Test]
    public void Adds() => Assert.That(Calculator.Add(1, 2), Is.EqualTo(3));

    [Test]
    public void FailsOnPurpose() => Assert.That(Calculator.Add(2, 2), Is.EqualTo(5));

    [Test, Ignore("not yet")]
    public void Skipped() { }

    [TestCase(4, 2, 2)]
    [TestCase(9, 3, 3)]
    public void Divides(int a, int b, int expected) => Assert.That(Calculator.Divide(a, b), Is.EqualTo(expected));
}
